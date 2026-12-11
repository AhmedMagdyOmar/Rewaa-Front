import { useProviderProfile } from "@/hooks/use-auth-queries";
import { useAuthStore } from "@/lib/stores/auth-store";

/**
 * Permission helper for the provider dashboard.
 *
 * Permissions come from `permissions` on the provider profile (shared react-query
 * cache with the sidebar). The owner and instructors get their full authority
 * list from the backend, so no role special-casing is needed here.
 *
 * Until the profile has loaded (or if it failed to load) permissions are unknown
 * and everything is allowed in the UI: the backend still enforces every action,
 * and a 403 renders the "no permission" state.
 */
export function usePermissions() {
  // Never fire the provider profile request from a student session (it would 401).
  const isProvider = useAuthStore((s) => s.role === "provider");
  const { data } = useProviderProfile({ enabled: isProvider });
  const profile = data as { permissions?: string[] } | undefined;
  const known = Array.isArray(profile?.permissions);
  const granted = new Set(profile?.permissions ?? []);

  return {
    known,
    can: (authority: string) => !known || granted.has(authority),
    canAny: (authorities: readonly string[]) =>
      !known || authorities.some((authority) => granted.has(authority)),
  };
}

/** `useCan(AUTHORITIES.course.create)` -> boolean */
export function useCan(authority: string): boolean {
  return usePermissions().can(authority);
}
