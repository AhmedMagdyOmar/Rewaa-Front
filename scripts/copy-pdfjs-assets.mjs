// Copies the pdf.js files the in-app PDF viewer loads at runtime (src/components/ui/pdf-viewer.tsx)
// from the installed pdfjs-dist into public/pdfjs/ (git-ignored), so they always match the
// installed library: its worker, Adobe CMaps, the standard fonts for PDFs that do not embed
// them, and the image decoders (wasm). Runs before `next dev` and `next build`.
// Usage: node scripts/copy-pdfjs-assets.mjs
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve("pdfjs-dist/package.json"));
const outDir = path.join(process.cwd(), "public", "pdfjs");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
// The legacy build runs on older phones too; the viewer imports the matching library.
cpSync(
  path.join(pkgDir, "legacy", "build", "pdf.worker.min.mjs"),
  path.join(outDir, "pdf.worker.min.mjs"),
);
for (const dir of ["cmaps", "standard_fonts", "wasm"]) {
  cpSync(path.join(pkgDir, dir), path.join(outDir, dir), { recursive: true });
}
console.log(`pdf.js assets copied to ${path.relative(process.cwd(), outDir)}`);
