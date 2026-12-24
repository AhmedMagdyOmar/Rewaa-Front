import * as React from "react";

/**
 * The lesson the student opened last, kept on this device (the API does not tell). Stored per
 * student, so a shared phone never offers one student another's lesson.
 */
export interface LastLesson {
  courseId: number;
  lessonId: number;
}

const storageKey = (userId: number | string) => `rewaa_last_lesson_${userId}`;

export function saveLastLesson(userId: number | string | undefined, lesson: LastLesson) {
  if (!userId) return;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(lesson));
  } catch {
    // Storage full or blocked: the home page falls back to the courses' progress.
  }
}

const noSubscription = () => () => {};

export function useLastLesson(userId: number | string | undefined): LastLesson | null {
  const raw = React.useSyncExternalStore(
    noSubscription,
    () => {
      try {
        return userId ? localStorage.getItem(storageKey(userId)) : null;
      } catch {
        return null;
      }
    },
    () => null,
  );
  return React.useMemo(() => {
    if (!raw) return null;
    try {
      const saved = JSON.parse(raw) as Partial<LastLesson> | null;
      return saved && typeof saved.courseId === "number" && typeof saved.lessonId === "number"
        ? { courseId: saved.courseId, lessonId: saved.lessonId }
        : null;
    } catch {
      return null;
    }
  }, [raw]);
}
