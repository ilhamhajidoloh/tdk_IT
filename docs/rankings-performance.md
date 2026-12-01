# Ranking API database setup

Run this once against each existing database before deploying the ranking API
change. The ranking request no longer runs the general-purpose schema migration.
Keep schema changes out of the request path, especially on serverless cold starts.

```sql
ALTER TABLE public.system_settings
  ADD COLUMN IF NOT EXISTS is_ranking_released BOOLEAN DEFAULT false;

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS sort_order INTEGER;

CREATE INDEX IF NOT EXISTS idx_classroom_students_setting_classroom
  ON public.classroom_students (setting_id, classroom_id);

CREATE INDEX IF NOT EXISTS idx_subjects_setting_id
  ON public.subjects (setting_id);

CREATE INDEX IF NOT EXISTS idx_rankings_grades_term_student
  ON public.grades (term, student_id);
```

The first two indexes support the enrollment and subject lookups for one term.
The grades index supports `term = ... AND student_id = ANY(...)`, including the
two-term variant. The existing unique index on `(student_id, subject, term)`
cannot use `term` as its leading search key. Index creation may take time on a
large database, so run it separately from API traffic.

To identify the remaining bottleneck, record the duration and row count of the
settings, subjects, enrollment, and grades queries for the same `settingId`.
Use `EXPLAIN (ANALYZE, BUFFERS)` on the grades and enrollment queries with
representative parameters. Compare cold and warm requests. The API still
computes every student's rank on each request, because ranks depend on all
students' current scores. Its response is `private, no-store` so new grades and
ranking publication changes are visible immediately.
