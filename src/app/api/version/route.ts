import { readFileSync } from "node:fs";
import path from "node:path";

// Always answered by the running server, never cached: open apps poll it to notice a deploy.
export const dynamic = "force-dynamic";

let buildId: string | null = null;

/** The running build's id (Next writes .next/BUILD_ID; the standalone server ships it). */
function currentBuildId(): string {
  if (buildId) return buildId;
  try {
    buildId = readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim();
  } catch {
    // No build id (dev server): fall back to this server process, which still changes per deploy.
    buildId = `process-${Date.now().toString(36)}`;
  }
  return buildId;
}

export function GET() {
  return Response.json(
    { build: currentBuildId() },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
