/**
 * Provider authority names. These mirror backend `App\Enums\AuthorityEnum`
 * (the strings returned in `permissions` by GET /api/dashboard/provider/profile).
 * The provider owner and instructors receive their full set from the backend,
 * assistants receive the permissions of their roles.
 */
export const AUTHORITIES = {
  course: {
    read: "provider_courses:read",
    create: "provider_courses:create",
    update: "provider_courses:update",
    delete: "provider_courses:delete",
  },
  activationCode: {
    read: "provider_activation_codes:read",
    create: "provider_activation_codes:create",
  },
  exam: {
    read: "provider_exams:read",
    create: "provider_exams:create",
    update: "provider_exams:update",
    delete: "provider_exams:delete",
  },
  question: {
    read: "provider_questions:read",
    create: "provider_questions:create",
    update: "provider_questions:update",
    delete: "provider_questions:delete",
  },
  student: {
    read: "provider_students:read",
    create: "provider_students:create",
    update: "provider_students:update",
    delete: "provider_students:delete",
  },
  teacher: {
    read: "provider_teachers:read",
    create: "provider_teachers:create",
    update: "provider_teachers:update",
    delete: "provider_teachers:delete",
  },
  assistant: {
    read: "provider_admins:read",
    create: "provider_admins:create",
    update: "provider_admins:update",
    delete: "provider_admins:delete",
  },
  educationalStage: {
    read: "provider_educational_stages:read",
    create: "provider_educational_stages:create",
    update: "provider_educational_stages:update",
    delete: "provider_educational_stages:delete",
  },
  subject: {
    read: "provider_subjects:read",
    create: "provider_subjects:create",
    update: "provider_subjects:update",
    delete: "provider_subjects:delete",
  },
  announcement: {
    read: "provider_announcements:read",
    create: "provider_announcements:create",
    update: "provider_announcements:update",
    delete: "provider_announcements:delete",
  },
  paymentAccount: {
    read: "provider_payment_accounts:read",
    create: "provider_payment_accounts:create",
    update: "provider_payment_accounts:update",
    delete: "provider_payment_accounts:delete",
  },
  finance: {
    readOrders: "provider_orders:read",
    readPayments: "provider_payments:read",
    reviewPayments: "provider_payments:review",
    readFinance: "provider_finance:read",
    readWallet: "provider_wallets:read",
    updateWallet: "provider_wallets:update",
  },
} as const;

/** True when an API error is an HTTP 403 (authenticated but not allowed). */
export function isForbiddenError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { response?: { status?: number } }).response?.status === 403
  );
}
