import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { verifyUser } from "@/app/lib/verifyUser";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { getGradeReleaseState } from "@/app/lib/gradeReleaseQuery";

export async function GET(req: NextRequest) {
  const user = await verifyUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const context = await getSchoolContext(req);

  const settingId = req.nextUrl.searchParams.get("settingId");
  if (!settingId) return NextResponse.json({ error: "settingId required" }, { status: 400 });

  const mode = req.nextUrl.searchParams.get("mode") || "single";
  const includeActivityScores = req.nextUrl.searchParams.get("includeActivityScores") === "true";
  const includeDetails = req.nextUrl.searchParams.get("includeDetails") === "1";

  const settingRes = await pool.query(
    "SELECT academic_year, term, midterm_max_score, final_max_score, is_ranking_released, school_id FROM system_settings WHERE id = $1",
    [settingId]
  );
  if (settingRes.rows.length === 0) {
    return NextResponse.json({ error: "Setting not found" }, { status: 404 });
  }
  const {
    academic_year,
    term: settingTerm,
    midterm_max_score: defaultMidMax,
    final_max_score: defaultFinMax,
    is_ranking_released: isRankingReleased,
    school_id: settingSchoolId,
  } = settingRes.rows[0];

  if (!context?.isSuperAdmin && settingSchoolId && context?.schoolId && settingSchoolId !== context.schoolId) {
    return NextResponse.json({ error: "Forbidden: Cannot access other school's data" }, { status: 403 });
  }

  // Students may only retrieve their own rank, and only after the admin
  // explicitly publishes rankings for this term.
  const studentId = user.role === "student" ? user.student_id : null;
  if (user.role === "student" && (!studentId || isRankingReleased !== true)) {
    return NextResponse.json({ error: "Rankings are not published" }, { status: 403 });
  }

  // Ranks (and the combined scores behind them) wait for the grades themselves.
  if (user.role === "student") {
    const release = await getGradeReleaseState(settingSchoolId || context?.schoolId || "00000000-0000-0000-0000-000000000001");
    const released = mode === "combined"
      ? !release.hiddenTerms.some(term => term.endsWith(`/${academic_year}`))
      : release.releasedSettingIds.has(Number(settingId));
    if (!released) return NextResponse.json({ error: "Grades are not released" }, { status: 403 });
  }

  if (mode === "combined") {
    const response = await handleCombined(settingId, academic_year, settingSchoolId ?? null, defaultMidMax, defaultFinMax, studentId, includeActivityScores, includeDetails);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  const termKey = `${settingTerm}/${academic_year}`;
  const response = await handleSingleTerm(settingId, termKey, settingSchoolId ?? null, defaultMidMax, defaultFinMax, studentId, includeActivityScores);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

async function handleSingleTerm(settingId: string, termKey: string, schoolId: string | null, defaultMidMax: number, defaultFinMax: number, studentId: string | null, includeActivityScores: boolean) {
  const [subjectsRes, studentsRes] = await Promise.all([
    pool.query(
      `SELECT s.id, s.name, s.subject_type, s.midterm_max_score, s.final_max_score, s.credit_hours, s.sort_order,
              COALESCE(array_agg(sc.classroom_id) FILTER (WHERE sc.classroom_id IS NOT NULL AND NOT COALESCE(sc.score_enabled, TRUE)), '{}') AS score_disabled_classroom_ids
       FROM subjects s
       LEFT JOIN subject_classrooms sc ON sc.subject_id = s.id
       WHERE s.setting_id = $1
       GROUP BY s.id
       ORDER BY COALESCE(s.sort_order, 999) ASC, s.name ASC`,
      [settingId]
    ),
    pool.query(
      `SELECT st.id, st.name, st.student_id, cs.student_number, cs.classroom_id,
              c.name AS classroom_name, c.name_thai AS classroom_name_thai, c.name_rumi AS classroom_name_rumi, c.name_jawi AS classroom_name_jawi
       FROM students st
       JOIN classroom_students cs ON cs.student_id = st.id
       JOIN classrooms c ON c.id = cs.classroom_id AND c.setting_id = cs.setting_id
       WHERE cs.setting_id = $1
       ORDER BY c.name, cs.student_number NULLS LAST, st.name`,
      [settingId]
    ),
  ]);
  const subjects = subjectsRes.rows;

  const studentIds = studentsRes.rows.map((s: any) => s.student_id);
  if (studentIds.length === 0) {
    return NextResponse.json([]);
  }

  const gradesRes = schoolId
    ? await pool.query(
        `SELECT student_id, subject, midterm_score, final_score
         FROM grades WHERE term = $1 AND student_id = ANY($2) AND (school_id = $3 OR school_id IS NULL)`,
        [termKey, studentIds, schoolId]
      )
    : await pool.query(
        `SELECT student_id, subject, midterm_score, final_score
         FROM grades WHERE term = $1 AND student_id = ANY($2)`,
        [termKey, studentIds]
      );

  const gradeMap = new Map<string, { subject: string; midterm_score: number | null; final_score: number | null }[]>();
  for (const g of gradesRes.rows) {
    if (!gradeMap.has(g.student_id)) gradeMap.set(g.student_id, []);
    gradeMap.get(g.student_id)!.push({
      subject: g.subject,
      midterm_score: g.midterm_score !== null ? Number(g.midterm_score) : null,
      final_score: g.final_score !== null ? Number(g.final_score) : null,
    });
  }

  const subjectMap = new Map<string, any>(subjects.map((s: any) => [s.name?.trim().toLowerCase(), s]));

  const studentScores = calcStudentScores(studentsRes.rows, gradeMap, subjectMap, defaultMidMax, defaultFinMax, includeActivityScores);
  const result = assignRanks(studentScores);
  return NextResponse.json(studentId ? result.filter((row: any) => row.student_id === studentId) : result);
}

async function handleCombined(settingId: string, academicYear: string, schoolId: string | null, defaultMidMax: number, defaultFinMax: number, studentId: string | null, includeActivityScores: boolean, includeDetails: boolean = false) {
  const bothSettingsRes = schoolId
    ? await pool.query(
        `SELECT id, term, midterm_max_score, final_max_score FROM system_settings WHERE academic_year = $1 AND (school_id = $2 OR school_id IS NULL) ORDER BY term`,
        [academicYear, schoolId]
      )
    : await pool.query(
        `SELECT id, term, midterm_max_score, final_max_score FROM system_settings WHERE academic_year = $1 ORDER BY term`,
        [academicYear]
      );

  if (bothSettingsRes.rows.length < 2) {
    return NextResponse.json({ error: "ยังไม่มีข้อมูลครบทั้ง 2 เทอม", combined_available: false }, { status: 400 });
  }

  const settingIds = bothSettingsRes.rows.map((s: any) => s.id);
  const termKeys = bothSettingsRes.rows.map((s: any) => `${s.term}/${academicYear}`);

  const [allSubjectsRes, enrollmentsRes] = await Promise.all([
    pool.query(
      `SELECT s.id, s.name, s.subject_type, s.midterm_max_score, s.final_max_score, s.credit_hours, s.setting_id, s.sort_order,
              COALESCE(array_agg(sc.classroom_id) FILTER (WHERE sc.classroom_id IS NOT NULL), '{}') AS classroom_ids,
              COALESCE(array_agg(sc.classroom_id) FILTER (WHERE sc.classroom_id IS NOT NULL AND NOT COALESCE(sc.score_enabled, TRUE)), '{}') AS score_disabled_classroom_ids
       FROM subjects s
       LEFT JOIN subject_classrooms sc ON sc.subject_id = s.id
       WHERE s.setting_id = ANY($1)
       GROUP BY s.id
       ORDER BY COALESCE(s.sort_order, 999) ASC, s.name ASC`,
      [settingIds]
    ),
    pool.query(
      `SELECT st.id, st.name, st.student_id, cs.student_number, cs.classroom_id, cs.setting_id,
              c.name AS classroom_name, c.name_thai AS classroom_name_thai, c.name_rumi AS classroom_name_rumi, c.name_jawi AS classroom_name_jawi
       FROM students st
       JOIN classroom_students cs ON cs.student_id = st.id
       JOIN classrooms c ON c.id = cs.classroom_id AND c.setting_id = cs.setting_id
       WHERE cs.setting_id = ANY($1)
       ORDER BY c.name, cs.student_number NULLS LAST, st.name`,
      [settingIds]
    ),
  ]);

  // A student may have changed classrooms between the two terms; keep exactly
  // one row per student for the combined ranking, preferring the later term's
  // classroom for display.
  const latestSettingId = settingIds[settingIds.length - 1];
  const studentRowMap = new Map<string, any>();
  for (const row of enrollmentsRes.rows) {
    const existing = studentRowMap.get(row.student_id);
    if (!existing || row.setting_id === latestSettingId) {
      studentRowMap.set(row.student_id, row);
    }
  }
  const students = Array.from(studentRowMap.values());

  const studentIds = students.map((s: any) => s.student_id);
  if (studentIds.length === 0) {
    return NextResponse.json(includeDetails ? { rankings: [], subjects: [], grades: [] } : []);
  }

  const gradesRes = schoolId
    ? await pool.query(
        `SELECT student_id, subject, midterm_score, final_score, term
         FROM grades WHERE term = ANY($1) AND student_id = ANY($2) AND (school_id = $3 OR school_id IS NULL)`,
        [termKeys, studentIds, schoolId]
      )
    : await pool.query(
        `SELECT student_id, subject, midterm_score, final_score, term
         FROM grades WHERE term = ANY($1) AND student_id = ANY($2)`,
        [termKeys, studentIds]
      );

  const hasT1Grades = gradesRes.rows.some((g: any) => g.term === termKeys[0]);
  const hasT2Grades = gradesRes.rows.some((g: any) => g.term === termKeys[1]);

  if (!hasT1Grades || !hasT2Grades) {
    return NextResponse.json({ error: "ยังไม่มีคะแนนครบทั้ง 2 เทอม", combined_available: false }, { status: 400 });
  }

  const subjectMap = new Map<string, any>();
  for (const s of allSubjectsRes.rows) {
    const key = s.name?.trim().toLowerCase();
    if (!subjectMap.has(key)) {
      subjectMap.set(key, s);
    }
  }

  const gradeMap = new Map<string, { subject: string; midterm_score: number | null; final_score: number | null }[]>();
  const combinedGrades = new Map<string, Map<string, { midterm_total: number; final_total: number; count: number }>>();

  for (const g of gradesRes.rows) {
    if (!combinedGrades.has(g.student_id)) combinedGrades.set(g.student_id, new Map());
    const studentMap = combinedGrades.get(g.student_id)!;
    const subKey = g.subject?.trim().toLowerCase();
    if (!studentMap.has(subKey)) studentMap.set(subKey, { midterm_total: 0, final_total: 0, count: 0 });
    const entry = studentMap.get(subKey)!;
    entry.midterm_total += g.midterm_score !== null ? Number(g.midterm_score) : 0;
    entry.final_total += g.final_score !== null ? Number(g.final_score) : 0;
    entry.count++;
  }

  combinedGrades.forEach((subMap, studentId) => {
    const arr: { subject: string; midterm_score: number | null; final_score: number | null }[] = [];
    subMap.forEach((scores, subKey) => {
      arr.push({
        subject: subKey,
        midterm_score: scores.midterm_total,
        final_score: scores.final_total,
      });
    });
    gradeMap.set(studentId, arr);
  });

  const combinedSubjectMap = new Map<string, any>();
  subjectMap.forEach((sub, key) => {
    const subjectsForName = allSubjectsRes.rows.filter((s: any) => s.name?.trim().toLowerCase() === key);
    const totalMidMax = subjectsForName.reduce((sum: number, s: any) => sum + (Number(s.midterm_max_score) || Number(defaultMidMax) || 50), 0);
    const totalFinMax = subjectsForName.reduce((sum: number, s: any) => sum + (Number(s.final_max_score) || Number(defaultFinMax) || 50), 0);
    const classroomIds = Array.from(new Set(subjectsForName.flatMap((s: any) => Array.isArray(s.classroom_ids) ? s.classroom_ids : [])));
    combinedSubjectMap.set(key, {
      ...sub,
      midterm_max_score: totalMidMax,
      final_max_score: totalFinMax,
      classroom_ids: classroomIds,
    });
  });

  const combinedDefaultMidMax = Number(defaultMidMax) * 2;
  const combinedDefaultFinMax = Number(defaultFinMax) * 2;

  const studentScores = calcStudentScores(students, gradeMap, combinedSubjectMap, combinedDefaultMidMax, combinedDefaultFinMax, includeActivityScores);
  const result = assignRanks(studentScores);
  const filteredResult = studentId ? result.filter((row: any) => row.student_id === studentId) : result;

  if (!includeDetails) {
    return NextResponse.json(filteredResult);
  }

  let subjectsList = Array.from(combinedSubjectMap.values())
    .sort((a: any, b: any) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || String(a.name).localeCompare(String(b.name), "th"))
    .map((s: any) => ({
      id: s.id,
      name: s.name,
      name_rumi: null as string | null,
      name_jawi: null as string | null,
      subject_type: s.subject_type,
      midterm_max_score: s.midterm_max_score,
      final_max_score: s.final_max_score,
      sort_order: s.sort_order,
      classroom_ids: s.classroom_ids || [],
    }));

  if (subjectsList.length > 0) {
    try {
      const subNames = subjectsList.map((s) => s.name);
      const subKeys = subjectsList.map((s) => `subj_${s.id}`);
      const transRes = await pool.query(
        `SELECT key, thai, malay_rumi, malay_jawi
         FROM translations
         WHERE key = ANY($1)
            OR key = ANY($2)
            OR LOWER(thai) = ANY($3)
            OR LOWER(malay_rumi) = ANY($3)
            OR LOWER(malay_jawi) = ANY($3)`,
        [subNames, subKeys, subNames.map((n) => String(n).trim().toLowerCase())]
      );
      subjectsList = subjectsList.map((s) => {
        const lowerName = String(s.name).trim().toLowerCase();
        const match = transRes.rows.find(
          (t: any) =>
            t.key === s.name ||
            t.key === `subj_${s.id}` ||
            t.thai?.trim().toLowerCase() === lowerName ||
            t.malay_rumi?.trim().toLowerCase() === lowerName ||
            t.malay_jawi?.trim().toLowerCase() === lowerName
        );
        return match
          ? { ...s, name_rumi: match.malay_rumi || null, name_jawi: match.malay_jawi || null }
          : s;
      });
    } catch {
      // translations table may not exist on older schemas
    }
  }

  const gradesList: { student_id: string; subject: string; midterm_score: number | null; final_score: number | null }[] = [];
  gradeMap.forEach((arr, sId) => {
    if (studentId && sId !== studentId) return;
    for (const item of arr) {
      gradesList.push({
        student_id: sId,
        subject: item.subject,
        midterm_score: item.midterm_score,
        final_score: item.final_score,
      });
    }
  });

  return NextResponse.json({
    rankings: filteredResult,
    subjects: subjectsList,
    grades: gradesList,
  });
}

function calcStudentScores(
  students: any[],
  gradeMap: Map<string, { subject: string; midterm_score: number | null; final_score: number | null }[]>,
  subjectMap: Map<string, any>,
  defaultMidMax: number,
  defaultFinMax: number,
  includeActivityScores: boolean
) {
  return students.map((st: any) => {
    const sg = gradeMap.get(st.student_id) || [];
    let totalScore = 0;
    let maxPossible = 0;
    let totalGpaPoints = 0;
    let totalCredits = 0;

    sg.forEach(g => {
      const sub = subjectMap.get(g.subject?.trim().toLowerCase()) as any;
      const isActivity = sub?.subject_type === "activity";
      const activityHasScores = (Number(sub?.midterm_max_score) || 0) + (Number(sub?.final_max_score) || 0) > 0;
      const scoreDisabledForClassroom = Array.isArray(sub?.score_disabled_classroom_ids) && sub.score_disabled_classroom_ids.includes(st.classroom_id);
      if (isActivity && (!includeActivityScores || !activityHasScores || scoreDisabledForClassroom)) return;
      const mMax = Number(sub?.midterm_max_score) || Number(defaultMidMax) || 50;
      const fMax = Number(sub?.final_max_score) || Number(defaultFinMax) || 50;
      const credits = Number(sub?.credit_hours) || 1;
      const mid = g.midterm_score ?? 0;
      const fin = g.final_score ?? 0;
      const subTotal = mid + fin;
      const subMax = mMax + fMax;

      totalScore += subTotal;
      maxPossible += subMax;

      // Activities can affect the ranking percentage, but remain pass/fail and do not affect GPA.
      if (isActivity) return;
      const pct = subMax > 0 ? (subTotal / subMax) * 100 : 0;
      let point = 0;
      if (pct >= 80) point = 4;
      else if (pct >= 75) point = 3.5;
      else if (pct >= 70) point = 3;
      else if (pct >= 65) point = 2.5;
      else if (pct >= 60) point = 2;
      else if (pct >= 55) point = 1.5;
      else if (pct >= 50) point = 1;
      totalGpaPoints += point * credits;
      totalCredits += credits;
    });

    const percentage = maxPossible > 0 ? (totalScore / maxPossible) * 100 : 0;
    const gpa = totalCredits > 0 ? totalGpaPoints / totalCredits : 0;

    return {
      student_id: st.student_id,
      student_name: st.name,
      student_number: st.student_number,
      classroom_id: st.classroom_id,
      classroom_name: st.classroom_name,
      classroom_name_thai: st.classroom_name_thai || null,
      classroom_name_rumi: st.classroom_name_rumi || null,
      classroom_name_jawi: st.classroom_name_jawi || null,
      total_score: totalScore,
      max_possible: maxPossible,
      percentage: Math.round(percentage * 100) / 100,
      gpa: Math.round(gpa * 100) / 100,
      subject_count: sg.filter(g => {
        const sub = subjectMap.get(g.subject?.trim().toLowerCase()) as any;
        const isActivity = sub?.subject_type === "activity";
        const activityHasScores = (Number(sub?.midterm_max_score) || 0) + (Number(sub?.final_max_score) || 0) > 0;
        const scoreDisabledForClassroom = Array.isArray(sub?.score_disabled_classroom_ids) && sub.score_disabled_classroom_ids.includes(st.classroom_id);
        return !isActivity || (includeActivityScores && activityHasScores && !scoreDisabledForClassroom);
      }).length,
    };
  });
}

function assignRanks(studentScores: any[]) {
  studentScores.sort((a: any, b: any) => b.percentage - a.percentage || b.total_score - a.total_score);
  let schoolRank = 0;
  let prevPct = -1;
  let sameCount = 0;
  for (const s of studentScores) {
    if (s.percentage !== prevPct) {
      schoolRank += 1 + sameCount;
      sameCount = 0;
    } else {
      sameCount++;
    }
    s.school_rank = schoolRank;
    prevPct = s.percentage;
  }

  const classroomGroups = new Map<string, typeof studentScores>();
  for (const s of studentScores) {
    if (!classroomGroups.has(s.classroom_id)) classroomGroups.set(s.classroom_id, []);
    classroomGroups.get(s.classroom_id)!.push(s);
  }
  classroomGroups.forEach(group => {
    group.sort((a: any, b: any) => b.percentage - a.percentage || b.total_score - a.total_score);
    let rank = 0;
    let prev = -1;
    let same = 0;
    for (const s of group) {
      if (s.percentage !== prev) {
        rank += 1 + same;
        same = 0;
      } else {
        same++;
      }
      s.classroom_rank = rank;
      prev = s.percentage;
    }
  });

  const totalStudents = studentScores.length;
  return studentScores.map((s: any) => ({
    ...s,
    school_total: totalStudents,
    classroom_total: classroomGroups.get(s.classroom_id)?.length || 0,
  }));
}
