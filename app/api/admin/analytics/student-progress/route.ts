import { NextRequest, NextResponse } from "next/server";
import { verifyUser } from "@/app/lib/verifyUser";
import pool from "@/app/lib/db";
import { assertSettingInSchool } from "@/app/lib/schoolScope";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { assessScore } from "@/app/lib/studentScore";

interface SettingRow {
  id: string | number;
  academic_year: string;
  term: string;
  midterm_max_score: string | number | null;
  final_max_score: string | number | null;
  school_id?: string | null;
}

interface EnrollmentRow {
  setting_id: string | number;
  classroom_id: string;
  academic_year: string;
  term: string;
  classroom_name: string | null;
  classroom_name_thai: string | null;
  classroom_name_rumi: string | null;
  classroom_name_jawi: string | null;
}

interface GradeRow {
  student_id: string;
  subject: string;
  midterm_score: string | number | null;
  final_score: string | number | null;
  term: string;
}

interface SubjectConfigRow {
  subject_type: string | null;
  score_display_mode: string | null;
  setting_id: string | number;
  name: string;
  midterm_max_score: string | number | null;
  final_max_score: string | number | null;
  sort_order: string | number | null;
  academic_year: string;
  term: string;
  default_mid_max: string | number | null;
  default_fin_max: string | number | null;
}

function getGradePoint(percentage: number): { grade: string; point: number } {
  if (percentage >= 80) return { grade: "4.0", point: 4.0 };
  if (percentage >= 75) return { grade: "3.5", point: 3.5 };
  if (percentage >= 70) return { grade: "3.0", point: 3.0 };
  if (percentage >= 65) return { grade: "2.5", point: 2.5 };
  if (percentage >= 60) return { grade: "2.0", point: 2.0 };
  if (percentage >= 55) return { grade: "1.5", point: 1.5 };
  if (percentage >= 50) return { grade: "1.0", point: 1.0 };
  return { grade: "0.0", point: 0.0 };
}

function parseTermKey(termKey: string): { term: string; academicYear: string } {
  const parts = String(termKey || "").split("/");
  if (parts.length === 2) {
    return { term: parts[0].trim(), academicYear: parts[1].trim() };
  }
  return { term: "1", academicYear: termKey };
}

function compareTermKeys(a: string, b: string): number {
  const pa = parseTermKey(a);
  const pb = parseTermKey(b);
  const yearDiff = Number(pa.academicYear) - Number(pb.academicYear);
  if (!Number.isNaN(yearDiff) && yearDiff !== 0) return yearDiff;
  if (pa.academicYear !== pb.academicYear) return pa.academicYear.localeCompare(pb.academicYear);
  const termDiff = Number(pa.term) - Number(pb.term);
  if (!Number.isNaN(termDiff) && termDiff !== 0) return termDiff;
  return pa.term.localeCompare(pb.term);
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

export async function GET(req: NextRequest) {
  try {
    const permError = await requirePermission(req, "analytics.view");
    if (permError) return permError;

    const user = await verifyUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settingId = req.nextUrl.searchParams.get("settingId");
    const studentId = req.nextUrl.searchParams.get("studentId")?.trim() || null;

    if (!settingId) {
      return NextResponse.json({ error: "settingId is required" }, { status: 400 });
    }
    const settingScopeError = await assertSettingInSchool(req, settingId);
    if (settingScopeError) return settingScopeError;

    // 1. Validate setting and get school_id
    const settingRes = await pool.query(
      `SELECT id, academic_year, term, midterm_max_score, final_max_score, school_id
       FROM system_settings
       WHERE id = $1`,
      [settingId]
    );
    if (settingRes.rows.length === 0) {
      return NextResponse.json({ error: "Setting not found" }, { status: 404 });
    }

    const currentSetting = settingRes.rows[0];
    const schoolId: string | null = currentSetting.school_id || null;

    // Mode 1: Roster listing for the selected term (when studentId is omitted)
    if (!studentId) {
      const studentsRes = await pool.query(
        `SELECT st.id, st.student_id, st.name, st.gender,
                cs.classroom_id, cs.student_number,
                c.name AS classroom_name,
                c.name_thai AS classroom_name_thai,
                c.name_rumi AS classroom_name_rumi,
                c.name_jawi AS classroom_name_jawi
         FROM students st
         JOIN classroom_students cs ON cs.student_id = st.id
         JOIN classrooms c ON c.id = cs.classroom_id AND c.setting_id = cs.setting_id
         WHERE cs.setting_id = $1
         ORDER BY c.name ASC, COALESCE(cs.student_number, 999999) ASC, st.name ASC`,
        [settingId]
      );

      return NextResponse.json({
        setting_id: Number(settingId),
        academic_year: String(currentSetting.academic_year),
        term: String(currentSetting.term),
        students: studentsRes.rows,
      });
    }

    // Mode 2: Individual student progress across all terms & academic years
    const studentRes = await pool.query(
      `SELECT id, student_id, name, gender
       FROM students
       WHERE student_id = $1
         AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)
       LIMIT 1`,
      [studentId, schoolId]
    );

    if (studentRes.rows.length === 0) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const student = studentRes.rows[0];

    // Fetch all settings for this school, student enrollments, student grades, and classroom averages in parallel
    const [allSettingsRes, enrollmentsRes, gradesRes, classAvgRes] = await Promise.all([
      pool.query(
        `SELECT id, academic_year, term, midterm_max_score, final_max_score
         FROM system_settings
         WHERE ($1::uuid IS NULL AND school_id IS NULL) OR school_id = $1`,
        [schoolId]
      ),
      pool.query(
        `SELECT cs.setting_id, cs.classroom_id,
                ss.academic_year, ss.term,
                c.name AS classroom_name,
                c.name_thai AS classroom_name_thai,
                c.name_rumi AS classroom_name_rumi,
                c.name_jawi AS classroom_name_jawi
         FROM classroom_students cs
         JOIN classrooms c ON c.id = cs.classroom_id AND c.setting_id = cs.setting_id
         JOIN system_settings ss ON ss.id = cs.setting_id
         WHERE cs.student_id = $1
           AND ($2::uuid IS NULL OR ss.school_id = $2 OR ss.school_id IS NULL)`,
        [student.id, schoolId]
      ),
      pool.query(
        `SELECT student_id, subject, midterm_score, final_score, term
         FROM grades
         WHERE student_id = $1
           AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)
           AND (midterm_score IS NOT NULL OR final_score IS NOT NULL)`,
        [student.student_id, schoolId]
      ),
      pool.query(
        `SELECT g.term,
                LOWER(TRIM(g.subject)) AS subject_key,
                g.midterm_score,
                g.final_score
         FROM classroom_students my_cs
         JOIN classroom_students cs
           ON cs.classroom_id = my_cs.classroom_id
          AND cs.setting_id = my_cs.setting_id
         JOIN students st ON st.id = cs.student_id
         JOIN system_settings ss ON ss.id = cs.setting_id
         JOIN grades g
           ON g.student_id = st.student_id
          AND g.term = CONCAT(ss.term, '/', ss.academic_year)
          AND ($2::uuid IS NULL OR g.school_id = $2 OR g.school_id IS NULL)
         WHERE my_cs.student_id = $1
           AND (g.midterm_score IS NOT NULL OR g.final_score IS NOT NULL)`,
        [student.id, schoolId]
      ),
    ]);

    const settingByTermKey = new Map<string, SettingRow>();
    const settingIds: number[] = [];
    (allSettingsRes.rows as SettingRow[]).forEach((row) => {
      const key = `${row.term}/${row.academic_year}`;
      settingByTermKey.set(key, row);
      settingIds.push(Number(row.id));
    });

    // Fetch subjects config across those settings for accurate per-term max scores & sort order
    const subjectConfigMap = new Map<
      string,
      { name: string; midterm_max: number; final_max: number; sort_order: number; subject_type: string | null; score_display_mode: string | null }
    >();
    const subjectDisplayMap = new Map<string, { name: string; sort_order: number }>();

    if (settingIds.length > 0) {
      const subjectsRes = await pool.query(
        `SELECT s.setting_id, s.name, s.midterm_max_score, s.final_max_score, s.sort_order, s.subject_type, s.score_display_mode,
                ss.academic_year, ss.term,
                ss.midterm_max_score AS default_mid_max,
                ss.final_max_score AS default_fin_max
         FROM subjects s
         JOIN system_settings ss ON ss.id = s.setting_id
         WHERE s.setting_id = ANY($1::bigint[])
         ORDER BY ss.academic_year ASC, ss.term ASC`,
        [settingIds]
      );

      (subjectsRes.rows as SubjectConfigRow[]).forEach((s) => {
        const termKey = `${s.term}/${s.academic_year}`;
        const subjKey = String(s.name || "").trim().toLowerCase();
        if (!subjKey) return;

        const midMax =
          s.midterm_max_score !== null && s.midterm_max_score !== undefined
            ? Number(s.midterm_max_score)
            : Number(s.default_mid_max) || 50;
        const finMax =
          s.final_max_score !== null && s.final_max_score !== undefined
            ? Number(s.final_max_score)
            : Number(s.default_fin_max) || 50;
        const sortOrder = s.sort_order !== null && s.sort_order !== undefined ? Number(s.sort_order) : 999;

        subjectConfigMap.set(`${termKey}::${subjKey}`, {
          name: s.name.trim(),
          midterm_max: midMax,
          final_max: finMax,
          sort_order: sortOrder,
          subject_type: s.subject_type,
          score_display_mode: s.score_display_mode,
        });
        // Later terms overwrite earlier ones so display name reflects the most recent naming
        subjectDisplayMap.set(subjKey, { name: s.name.trim(), sort_order: sortOrder });
      });
    }

    const enrollmentByTermKey = new Map<string, EnrollmentRow>();
    (enrollmentsRes.rows as EnrollmentRow[]).forEach((e) => {
      enrollmentByTermKey.set(`${e.term}/${e.academic_year}`, e);
    });

    const maximaFor = (termKey: string, subjKey: string) => {
      const setting = settingByTermKey.get(termKey);
      const subjCfg = subjectConfigMap.get(`${termKey}::${subjKey}`);
      return {
        subjCfg,
        midtermMax: subjCfg ? subjCfg.midterm_max : (setting ? Number(setting.midterm_max_score) || 50 : 50),
        finalMax: subjCfg ? subjCfg.final_max : (setting ? Number(setting.final_max_score) || 50 : 50),
      };
    };
    // Whether both required parts are in; a missing one must not read as zero.
    const isComplete = (termKey: string, subjKey: string, midterm_score: number | null, final_score: number | null) => {
      const { subjCfg, midtermMax, finalMax } = maximaFor(termKey, subjKey);
      return assessScore(
        { midterm_score, final_score },
        { subject_type: subjCfg?.subject_type, score_display_mode: subjCfg?.score_display_mode, midterm_max_score: midtermMax, final_max_score: finalMax },
        { midterm: midtermMax, final: finalMax },
      ).status === "graded";
    };

    const average = (values: number[]) => (values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null);
    const classScores = new Map<string, { total: number[]; midterm: number[]; final: number[] }>();
    for (const row of classAvgRes.rows as { term: string; subject_key: string; midterm_score: number | string | null; final_score: number | string | null }[]) {
      const key = `${row.term}::${row.subject_key}`;
      const entry = classScores.get(key) ?? { total: [], midterm: [], final: [] };
      const mid = row.midterm_score === null ? null : Number(row.midterm_score);
      const fin = row.final_score === null ? null : Number(row.final_score);
      if (mid !== null) entry.midterm.push(mid);
      if (fin !== null) entry.final.push(fin);
      if (isComplete(String(row.term).trim(), row.subject_key, mid, fin)) entry.total.push((mid ?? 0) + (fin ?? 0));
      classScores.set(key, entry);
    }
    const classAvgMap = new Map<string, { avg_total: number | null; avg_midterm: number | null; avg_final: number | null }>();
    classScores.forEach((entry, key) => {
      classAvgMap.set(key, { avg_total: average(entry.total), avg_midterm: average(entry.midterm), avg_final: average(entry.final) });
    });

    const termSet = new Set<string>();
    const subjectKeysPresent = new Set<string>();

    const records = (gradesRes.rows as GradeRow[])
      .map((g) => {
        const termKey = String(g.term || "").trim();
        const subjRaw = String(g.subject || "").trim();
        const subjKey = subjRaw.toLowerCase();
        if (!termKey || !subjKey) return null;

        const { term, academicYear } = parseTermKey(termKey);
        const { subjCfg, midtermMax, finalMax } = maximaFor(termKey, subjKey);
        const totalMax = midtermMax + finalMax > 0 ? midtermMax + finalMax : 100;

        // Exclude scoreless activities if explicitly configured to 0
        if (subjCfg && subjCfg.midterm_max + subjCfg.final_max <= 0) {
          return null;
        }

        const midtermScore = g.midterm_score !== null ? Number(g.midterm_score) : null;
        const finalScore = g.final_score !== null ? Number(g.final_score) : null;
        const complete = isComplete(termKey, subjKey, midtermScore, finalScore);
        const totalScore = complete ? (midtermScore ?? 0) + (finalScore ?? 0) : null;

        const totalPct = totalScore !== null && totalMax > 0 ? round2((totalScore * 100) / totalMax) : null;
        const midtermPct =
          midtermScore !== null && midtermMax > 0 ? round2((midtermScore * 100) / midtermMax) : null;
        const finalPct =
          finalScore !== null && finalMax > 0 ? round2((finalScore * 100) / finalMax) : null;

        const { grade, point } = totalScore !== null
          ? getGradePoint((totalScore * 100) / totalMax)
          : { grade: "รอคะแนน", point: null };

        const classAvg = classAvgMap.get(`${termKey}::${subjKey}`);
        const classAvgTotal = classAvg && classAvg.avg_total !== null ? round2(classAvg.avg_total) : null;
        const classAvgMidterm =
          classAvg && classAvg.avg_midterm !== null ? round2(classAvg.avg_midterm) : null;
        const classAvgFinal =
          classAvg && classAvg.avg_final !== null ? round2(classAvg.avg_final) : null;

        const classAvgTotalPct =
          classAvgTotal !== null && totalMax > 0 ? round2((classAvgTotal * 100) / totalMax) : null;
        const classAvgMidtermPct =
          classAvgMidterm !== null && midtermMax > 0
            ? round2((classAvgMidterm * 100) / midtermMax)
            : null;
        const classAvgFinalPct =
          classAvgFinal !== null && finalMax > 0 ? round2((classAvgFinal * 100) / finalMax) : null;

        const enrollment = enrollmentByTermKey.get(termKey);

        termSet.add(termKey);
        subjectKeysPresent.add(subjKey);
        if (!subjectDisplayMap.has(subjKey)) {
          subjectDisplayMap.set(subjKey, { name: subjRaw, sort_order: 999 });
        }

        return {
          term_key: termKey,
          academic_year: academicYear,
          term,
          classroom_name: enrollment?.classroom_name || null,
          classroom_name_thai: enrollment?.classroom_name_thai || null,
          classroom_name_rumi: enrollment?.classroom_name_rumi || null,
          classroom_name_jawi: enrollment?.classroom_name_jawi || null,
          subject_key: subjKey,
          subject_name: subjectDisplayMap.get(subjKey)?.name || subjRaw,
          midterm_score: midtermScore !== null ? round2(midtermScore) : null,
          final_score: finalScore !== null ? round2(finalScore) : null,
          total_score: totalScore !== null ? round2(totalScore) : null,
          midterm_max: midtermMax,
          final_max: finalMax,
          total_max: totalMax,
          midterm_pct: midtermPct,
          final_pct: finalPct,
          total_pct: totalPct,
          grade,
          grade_point: point,
          class_avg_total: classAvgTotal,
          class_avg_midterm: classAvgMidterm,
          class_avg_final: classAvgFinal,
          class_avg_total_pct: classAvgTotalPct,
          class_avg_midterm_pct: classAvgMidtermPct,
          class_avg_final_pct: classAvgFinalPct,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => compareTermKeys(a.term_key, b.term_key));

    const sortedTermKeys = Array.from(termSet).sort(compareTermKeys);
    const terms = sortedTermKeys.map((tk) => {
      const { term, academicYear } = parseTermKey(tk);
      const enrollment = enrollmentByTermKey.get(tk);
      return {
        term_key: tk,
        academic_year: academicYear,
        term,
        classroom_name: enrollment?.classroom_name || null,
        classroom_name_thai: enrollment?.classroom_name_thai || null,
        classroom_name_rumi: enrollment?.classroom_name_rumi || null,
        classroom_name_jawi: enrollment?.classroom_name_jawi || null,
      };
    });

    const academicYears = Array.from(new Set(terms.map((t) => t.academic_year))).sort((a, b) => {
      const diff = Number(a) - Number(b);
      return !Number.isNaN(diff) ? diff : a.localeCompare(b);
    });

    const subjects = Array.from(subjectKeysPresent)
      .map((key) => ({
        subject_key: key,
        subject_name: subjectDisplayMap.get(key)?.name || key,
        sort_order: subjectDisplayMap.get(key)?.sort_order ?? 999,
      }))
      .sort((a, b) => a.sort_order - b.sort_order || a.subject_name.localeCompare(b.subject_name))
      .map(({ subject_key, subject_name }) => ({ subject_key, subject_name }));

    return NextResponse.json({
      student: {
        id: student.id,
        student_id: student.student_id,
        name: student.name,
        gender: student.gender,
      },
      academic_years: academicYears,
      terms,
      subjects,
      records,
    });
  } catch (error: unknown) {
    console.error("Error in student-progress analytics route:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
