import type { BackendMyCourse } from "@/types/api-contracts";

export const myCourseId = (course: BackendMyCourse) => Number(course.course_id ?? course.id);

export const myCourseProgress = (course: BackendMyCourse) =>
  Math.min(
    100,
    Math.max(0, Math.round(course.progress?.percentage ?? course.progress_percentage ?? 0)),
  );

export function hasCourseAccess(course: BackendMyCourse) {
  const end = course.expires_at ?? course.access_ends_at;
  return !end || new Date(end).getTime() > Date.now();
}
