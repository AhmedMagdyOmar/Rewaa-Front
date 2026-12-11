import type { AssistantPermission } from "@/types/settings";

/**
 * Maps the UI permission groups to the provider authorities accepted by the
 * backend (AuthorityEnum::providerValues(), validated by StoreAdminRequest /
 * UpdateAdminRequest `permissions.*`).
 */
export const ASSISTANT_PERMISSION_AUTHORITIES: Record<AssistantPermission, string[]> = {
  "manage-courses": [
    "provider_courses:read",
    "provider_courses:create",
    "provider_courses:update",
    "provider_courses:delete",
  ],
  "manage-exams-and-questions": [
    "provider_exams:read",
    "provider_exams:create",
    "provider_exams:update",
    "provider_exams:delete",
    "provider_questions:read",
    "provider_questions:create",
    "provider_questions:update",
    "provider_questions:delete",
  ],
  "manage-students": [
    "provider_students:read",
    "provider_students:create",
    "provider_students:update",
    "provider_students:delete",
  ],
  "manage-billing": [
    "provider_orders:read",
    "provider_payments:read",
    "provider_payments:review",
    "provider_finance:read",
  ],
};

/** Every assistant needs dashboard access to use the provider dashboard at all. */
const BASE_AUTHORITIES = ["provider_dashboard:read"];

export function permissionsToAuthorities(groups: AssistantPermission[]): string[] {
  return Array.from(
    new Set([...BASE_AUTHORITIES, ...groups.flatMap((g) => ASSISTANT_PERMISSION_AUTHORITIES[g])]),
  );
}
