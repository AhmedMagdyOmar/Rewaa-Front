import type { NotificationsRole } from "@/lib/api/notifications-service";

type Params = Record<string, unknown> | undefined;

const id = (params: Params, key: string): string | null => {
  const v = params?.[key];
  return typeof v === "string" || typeof v === "number" ? String(v) : null;
};

/**
 * Maps NotificationResource `action.screen` (+ params) to a web route.
 * Returns null when the screen has no web equivalent (the row then only gets marked as read).
 */
export function getNotificationHref(
  role: NotificationsRole,
  screen: string | null | undefined,
  params?: Params,
): string | null {
  if (!screen) return null;

  if (role === "student") {
    const orderId = id(params, "order_id");
    const courseId = id(params, "course_id");
    const examId = id(params, "exam_id");
    switch (screen) {
      case "student_order_details":
        return orderId ? `/student-dashboard/orders/${orderId}` : "/student-dashboard/orders";
      case "student_my_courses":
        return "/student-dashboard/courses";
      case "student_wallet":
        return "/student-dashboard/wallet";
      case "student_profile":
      case "security_settings":
        return "/student-dashboard/profile";
      case "student_course_details":
      case "student_course_content":
      case "student_lesson_details":
        return courseId ? `/student-dashboard/courses/${courseId}` : "/student-dashboard/courses";
      case "student_exam_details":
        return examId ? `/student-dashboard/exams/${examId}` : "/student-dashboard/exams";
      case "student_exam_result":
        return "/student-dashboard/exams";
      default:
        return null;
    }
  }

  const studentId = id(params, "student_id");
  switch (screen) {
    case "provider_payment_details":
    case "provider_order_details":
      return "/dashboard/billing";
    case "provider_student_details":
      return studentId ? `/dashboard/students/${studentId}` : "/dashboard/students";
    case "provider_exam_complaint":
      return "/dashboard/exams";
    case "provider_team_member":
      return "/dashboard/settings";
    case "security_settings":
      return "/dashboard/profile";
    default:
      return null;
  }
}
