// Pure release rule shared by the API and the student pages.

export interface ReleaseSetting {
  is_grade_released?: boolean | null;
  grade_release_date?: string | null;
}

/** A scheduled date wins over the manual switch, which defaults to released. */
export function isGradeReleased(setting: ReleaseSetting, now: number = Date.now()): boolean {
  const date = setting.grade_release_date?.trim();
  if (date) return now >= new Date(date).getTime();
  return setting.is_grade_released !== false;
}
