import { cookies } from "next/headers";
import { NotificationOpenRedirect } from "@/components/dashboard/layout/NotificationOpenRedirect";

/**
 * Opened by the service worker when a device (push) notification is tapped.
 * The signed-in role comes from the session cookie; a notification meant for another
 * role (e.g. a different account signed in since) just opens the home page.
 */
export default async function NotificationOpenPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const pick = (key: string) => (typeof query[key] === "string" ? query[key] : undefined);

  const role = (await cookies()).get("rewaa_role")?.value === "student" ? "student" : "provider";
  const sameRole = pick("role") === role;

  return (
    <NotificationOpenRedirect
      role={role}
      notificationId={sameRole ? pick("notification_id") : undefined}
      screen={sameRole ? pick("screen") : undefined}
      params={sameRole ? pick("params") : undefined}
    />
  );
}
