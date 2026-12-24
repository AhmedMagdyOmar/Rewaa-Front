/**
 * PostCSS plugin (runs after Tailwind): dvh / svh / lvh for browsers that do not know them.
 *
 * Browsers before Chrome 108 and Safari 15.4 (older school tablets) drop a declaration such as
 * `min-height: 100dvh` completely. A full-height page then shrinks to its content and the light
 * page background shows below it, and a sheet limited to `88dvh` grows past the screen.
 *
 * Each such declaration is written in plain `vh` first, and the original follows inside
 * `@supports (height: 100dvh)`, so current browsers keep the exact value they had. Two plain
 * declarations in a row would not do: the build targets newer browsers and drops the first.
 */

const UNIT = /(\d*\.?\d+)[dsl]vh\b/gi;
const SUPPORTS = "(height: 100dvh)";

export default function viewportUnitsFallback() {
  return {
    postcssPlugin: "viewport-units-fallback",
    OnceExit(root, { AtRule }) {
      const found = [];
      root.walkDecls((decl) => {
        if (decl.prop.startsWith("--")) return;
        const vh = decl.value.replace(UNIT, "$1vh");
        if (vh === decl.value) return;
        for (let parent = decl.parent; parent; parent = parent.parent) {
          if (parent.type !== "atrule") continue;
          if (parent.name === "supports" && /\d[dsl]vh\b/i.test(parent.params)) return;
        }
        found.push([decl, vh]);
      });

      for (const [decl, vh] of found) {
        const current = new AtRule({ name: "supports", params: SUPPORTS, nodes: [] });
        current.append(decl.clone());
        decl.value = vh;
        decl.after(current);
      }
    },
  };
}
viewportUnitsFallback.postcss = true;
