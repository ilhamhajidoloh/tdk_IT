import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

const { Pool } = pg;

const MIGRATIONS = [
  {
    id: "001_initial_schema_baseline",
    run: async (pool) => {
      // system_settings columns
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS academic_head VARCHAR");
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS highest_grade_level VARCHAR");
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS data_retention_years INT DEFAULT 5");
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS auto_cleanup_enabled BOOLEAN DEFAULT true");
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS is_grade_released BOOLEAN DEFAULT true");
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS grade_release_date VARCHAR DEFAULT NULL");
      // Ranking visibility is deliberately separate from grade publication.
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS is_ranking_released BOOLEAN DEFAULT false");
      // Attendance is recorded as yearly totals, not a daily log. This value is
      // deliberately shared by every term in the same academic year.
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS attendance_total_weeks INTEGER DEFAULT 0");
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS academic_head_signature_key VARCHAR(255) DEFAULT NULL");

      await pool.query(`
        CREATE TABLE IF NOT EXISTS attendance_yearly_summaries (
          id BIGSERIAL PRIMARY KEY,
          school_id UUID NOT NULL,
          academic_year VARCHAR NOT NULL,
          subject_id TEXT NOT NULL,
          classroom_id TEXT NOT NULL,
          student_id VARCHAR NOT NULL,
          present_days INTEGER NOT NULL DEFAULT 0 CHECK (present_days >= 0),
          sick_leave_days INTEGER NOT NULL DEFAULT 0 CHECK (sick_leave_days >= 0),
          personal_leave_days INTEGER NOT NULL DEFAULT 0 CHECK (personal_leave_days >= 0),
          recorded_by TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW(),
          CONSTRAINT unique_yearly_attendance_summary
            UNIQUE (school_id, academic_year, subject_id, classroom_id, student_id)
        );
      `);

      // students columns
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS status VARCHAR DEFAULT 'active'");
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS graduation_year VARCHAR");
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMP");
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS status_note TEXT");
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS enrollment_date DATE");
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS graduation_date DATE");

      // users columns
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR DEFAULT 'active'");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS resigned_at TIMESTAMP");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS resignation_reason TEXT");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_co_admin BOOLEAN DEFAULT FALSE");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_permissions JSONB DEFAULT NULL");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS color VARCHAR(50) DEFAULT NULL");
      await pool.query("CREATE INDEX IF NOT EXISTS idx_users_is_co_admin ON users(is_co_admin) WHERE is_co_admin = TRUE");
      await pool.query("CREATE INDEX IF NOT EXISTS idx_users_permissions ON users USING GIN (admin_permissions)");

      // Subject ordering was added after the initial schema. Keep older schools compatible.
      await pool.query("ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sort_order INTEGER");
      await pool.query("ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS name_jawi TEXT");
      await pool.query("ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS village_thai TEXT");
      await pool.query("ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS village_rumi TEXT");
      await pool.query("ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS village_jawi TEXT");

      // A classroom belongs to one academic term, so its homeroom teacher must
      // be stored on the classroom rather than on the teacher's global profile.
      await pool.query("ALTER TABLE classrooms ADD COLUMN IF NOT EXISTS homeroom_teacher_id UUID REFERENCES users(id) ON DELETE SET NULL");
      await pool.query("CREATE INDEX IF NOT EXISTS idx_classrooms_homeroom_teacher ON classrooms(homeroom_teacher_id)");
      await pool.query(`
        UPDATE classrooms
           SET homeroom_teacher_id = (
             SELECT u.id
               FROM users u
              WHERE u.role = 'teacher'
                AND u.homeroom_classroom_id = classrooms.id::text
              ORDER BY u.id
              LIMIT 1
           )
         WHERE homeroom_teacher_id IS NULL
           AND EXISTS (
             SELECT 1
               FROM users u
              WHERE u.role = 'teacher'
                AND u.homeroom_classroom_id = classrooms.id::text
           )
      `);

      // A classroom may have several homeroom teachers, but a teacher may only be
      // homeroom teacher of one classroom per term. setting_id is copied from the
      // classroom so the database can enforce that rule with a unique constraint.
      await pool.query(`
        CREATE TABLE IF NOT EXISTS classroom_homeroom_teachers (
          classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
          teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          setting_id BIGINT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT now(),
          PRIMARY KEY (classroom_id, teacher_id),
          CONSTRAINT unique_homeroom_teacher_per_term UNIQUE (teacher_id, setting_id)
        )
      `);
      // classrooms.homeroom_teacher_id is the previous single-teacher column; it
      // is kept only as a migration source and is no longer read by the app.
      await pool.query(`
        INSERT INTO classroom_homeroom_teachers (classroom_id, teacher_id, setting_id)
        SELECT c.id, c.homeroom_teacher_id, c.setting_id
          FROM classrooms c
         WHERE c.homeroom_teacher_id IS NOT NULL
           AND c.setting_id IS NOT NULL
        ON CONFLICT DO NOTHING
      `);

      // student_gpa_digests table for long-term retention
      await pool.query(`
        CREATE TABLE IF NOT EXISTS student_gpa_digests (
          id SERIAL PRIMARY KEY,
          student_id BIGINT NOT NULL,
          academic_year VARCHAR NOT NULL,
          term VARCHAR NOT NULL,
          gpa NUMERIC DEFAULT 0,
          total_credits NUMERIC DEFAULT 0,
          grade_summary_json JSONB,
          created_at TIMESTAMP DEFAULT NOW()
        );
      `);

      // Term-based signatures for teachers and staff
      await pool.query(`
        CREATE TABLE IF NOT EXISTS teacher_term_signatures (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          setting_id BIGINT NOT NULL REFERENCES system_settings(id) ON DELETE CASCADE,
          signature_key VARCHAR(255) NOT NULL,
          created_at TIMESTAMPTZ DEFAULT now(),
          updated_at TIMESTAMPTZ DEFAULT now(),
          CONSTRAINT unique_teacher_term_signature UNIQUE (user_id, setting_id)
        );
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_teacher_term_signatures_school_setting
        ON teacher_term_signatures(school_id, setting_id);
      `);
    },
  },
  {
    id: "002_students_gender",
    run: async (pool) => {
      await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS gender VARCHAR(20) DEFAULT NULL;");
    },
  },
  {
    id: "003_graduation_flags",
    run: async (pool) => {
      await pool.query("ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS is_final_term BOOLEAN NOT NULL DEFAULT false;");
      await pool.query("ALTER TABLE classrooms ADD COLUMN IF NOT EXISTS is_graduating BOOLEAN NOT NULL DEFAULT false;");
    },
  },
  {
    id: "004_super_admin_nullable_school_id",
    run: async (pool) => {
      await pool.query("ALTER TABLE public.users ALTER COLUMN school_id DROP NOT NULL;");
      await pool.query("UPDATE public.users SET school_id = NULL WHERE role = 'super_admin' AND school_id IS NOT NULL;");
      await pool.query("ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_school_id_required_for_non_super_admin;");
      await pool.query(
        "ALTER TABLE public.users ADD CONSTRAINT users_school_id_required_for_non_super_admin CHECK (role = 'super_admin' OR school_id IS NOT NULL);"
      );
    },
  },
];

async function migrate() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.warn("[migrate] DATABASE_URL is not set; skipping schema migration.");
    return;
  }

  const isLocalDb =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  const pool = new Pool({
    connectionString,
    ssl: isLocalDb ? false : { rejectUnauthorized: false },
  });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    const appliedRes = await pool.query("SELECT id FROM schema_migrations");
    const appliedIds = new Set(appliedRes.rows.map((row) => row.id));
    const pending = MIGRATIONS.filter((m) => !appliedIds.has(m.id));

    if (pending.length === 0) {
      console.log("[migrate] No pending migrations. Skipping.");
      return;
    }

    console.log(`[migrate] Applying ${pending.length} pending migration(s)...`);
    for (const migration of pending) {
      console.log(`[migrate] -> Running ${migration.id}`);
      await migration.run(pool);
      await pool.query(
        "INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT (id) DO NOTHING",
        [migration.id]
      );
    }

    console.log("[migrate] Schema migrations completed.");
  } finally {
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error("[migrate] Schema migration failed:", err);
  process.exit(1);
});
