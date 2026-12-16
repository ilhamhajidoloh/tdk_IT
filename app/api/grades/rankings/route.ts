import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { verifyUser } from "@/app/lib/verifyUser";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { getGradeReleaseState } from "@/app/lib/gradeReleaseQuery";
import { combineTerms, studentSubjects, summarizeScores, truncatePercent } from "@/app/lib/studentScore";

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
      `SELECT s.id, s.name, s.subject_type, s.midterm_max_score, s.final_max_score, s.credit_hours, s.sort_order, s.score_display_mode,
              COALESCE(array_agg(sc.classroom_id) FILTER (WHERE sc.classroom_id IS NOT NULL), '{}') AS classroom_ids,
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

  const defaults = { midterm: Number(defaultMidMax ?? 50), final: Number(defaultFinMax ?? 50) };
  const studentScores = studentsRes.rows.map((st: any) =>
    scoreRow(st, studentSubjects<any, any>(subjects, gradeMap.get(st.student_id) || [], st.classroom_id), defaults, includeActivityScores));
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
      `SELECT s.id, s.name, s.subject_type, s.midterm_max_score, s.final_max_score, s.credit_hours, s.setting_id, s.sort_order, s.score_display_mode,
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

  const gradesByTerm = new Map<string, any[]>();
  for (const g of gradesRes.rows) {
    const key = `${g.term}|${g.student_id}`;
    if (!gradesByTerm.has(key)) gradesByTerm.set(key, []);
    gradesByTerm.get(key)!.push({
      subject: g.subject,
      midterm_score: g.midterm_score !== null ? Number(g.midterm_score) : null,
      final_score: g.final_score !== null ? Number(g.final_score) : null,
    });
  }
  const classroomByTerm = new Map<string, string>(
    enrollmentsRes.rows.map((row: any) => [`${row.setting_id}|${row.student_id}`, row.classroom_id]),
  );

  const rowsByStudent = new Map<string, any[]>(students.map((st: any) => [
    st.student_id,
    combineTerms<any, any>(bothSettingsRes.rows.map((setting: any) => {
      const classroomId = classroomByTerm.get(`${setting.id}|${st.student_id}`);
      return {
        rows: classroomId
          ? studentSubjects<any, any>(
              allSubjectsRes.rows.filter((s: any) => s.setting_id === setting.id),
              gradesByTerm.get(`${setting.term}/${academicYear}|${st.student_id}`) || [],
              classroomId,
            )
          : [],
        defaults: {
          midterm: Number(setting.midterm_max_score ?? defaultMidMax ?? 50),
          final: Number(setting.final_max_score ?? defaultFinMax ?? 50),
        },
      };
    })),
  ]));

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

  // Each combined row already carries its own maxima.
  const combinedDefaults = { midterm: 0, final: 0 };
  const studentScores = students.map((st: any) =>
    scoreRow(st, rowsByStudent.get(st.student_id) || [], combinedDefaults, includeActivityScores));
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
      score_display_mode: s.score_display_mode,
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

  // A part still missing in either term is sent as empty, never as a partial sum.
  const gradesList: { student_id: string; subject: string; midterm_score: number | null; final_score: number | null; midterm_max_score: number; final_max_score: number }[] = [];
  rowsByStudent.forEach((rows, sId) => {
    if (studentId && sId !== studentId) return;
    for (const { subject, grade } of rows) {
      gradesList.push({
        student_id: sId, subject: subject.name?.trim().toLowerCase(), ...grade,
        midterm_max_score: subject.midterm_max_score, final_max_score: subject.final_max_score,
      });
    }
  });

  return NextResponse.json({
    rankings: filteredResult,
    subjects: subjectsList,
    grades: gradesList,
  });
}

function scoreRow(st: any, rows: any[], defaults: { midterm: number; final: number }, includeActivities: boolean) {
  const summary = summarizeScores<any>(rows, defaults, { includeActivities });
  return {
    student_id: st.student_id,
    student_name: st.name,
    student_number: st.student_number,
    classroom_id: st.classroom_id,
    classroom_name: st.classroom_name,
    classroom_name_thai: st.classroom_name_thai || null,
    classroom_name_rumi: st.classroom_name_rumi || null,
    classroom_name_jawi: st.classroom_name_jawi || null,
    total_score: summary.total,
    max_possible: summary.max,
    percentage: truncatePercent(summary.percentage ?? 0),
    gpa: Math.round((summary.gpa ?? 0) * 100) / 100,
    subject_count: summary.graded,
    pending_count: summary.pending,
  };
}

// Students still missing a score are listed but not ranked.
function assignRanks(studentScores: any[]) {
  const byScore = (a: any, b: any) => b.percentage - a.percentage || b.total_score - a.total_score;
  const isComplete = (s: any) => s.pending_count === 0 && s.subject_count > 0;
  studentScores.sort((a: any, b: any) => Number(isComplete(b)) - Number(isComplete(a)) || byScore(a, b));

  const rank = (group: any[], field: "school_rank" | "classroom_rank") => {
    let place = 0;
    let previous = -1;
    group.filter(isComplete).sort(byScore).forEach((s, index) => {
      if (s.percentage !== previous) place = index + 1;
      s[field] = place;
      previous = s.percentage;
    });
  };
  for (const s of studentScores) {
    s.school_rank = null;
    s.classroom_rank = null;
  }
  rank(studentScores, "school_rank");

  const classroomGroups = new Map<string, any[]>();
  for (const s of studentScores) {
    if (!classroomGroups.has(s.classroom_id)) classroomGroups.set(s.classroom_id, []);
    classroomGroups.get(s.classroom_id)!.push(s);
  }
  classroomGroups.forEach(group => rank(group, "classroom_rank"));

  const rankedTotal = studentScores.filter(isComplete).length;
  return studentScores.map((s: any) => ({
    ...s,
    school_total: rankedTotal,
    classroom_total: classroomGroups.get(s.classroom_id)?.filter(isComplete).length || 0,
  }));
}
