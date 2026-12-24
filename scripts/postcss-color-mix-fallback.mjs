/**
 * PostCSS plugin (runs after Tailwind): translucent colours for browsers without color-mix().
 *
 * Tailwind writes a tint such as `bg-primary/10` as `color-mix(in oklab, var(--primary) 10%,
 * transparent)` and, for browsers that cannot read color-mix() (Chrome before 111, Safari before
 * 16.2: older school tablets and phones), falls back to the full colour. A light tint then
 * becomes a solid block, and the icon or text drawn on it in that same colour disappears.
 *
 * Outside the `@supports (color: color-mix(...))` blocks Tailwind adds for current browsers,
 * this rewrites each such mix into `rgb(<r g b> / 10%)`, which older browsers draw and which is
 * the same colour (mixing with `transparent` only lowers the alpha). Current browsers still take
 * the color-mix() inside the @supports block. A colour variable gets a companion
 * `--fallback-rgb-<name>` holding its channels, declared beside each of its definitions so it
 * follows light and dark mode. Variables with any definition it cannot read (oklch, a colour
 * with its own alpha) are left as they are.
 */

const PREFIX = "--fallback-rgb-";
const MIX =
  /color-mix\(in (?:oklab|srgb|lab|oklch), (var\(--([\w-]+)\)|#[\da-f]{3,8}|white|black) ([\d.]+)%, transparent\)/gi;

function insideSupports(node, test) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "atrule" && parent.name === "supports" && test(parent.params)) return true;
  }
  return false;
}

function hexChannels(hex) {
  let digits = hex.slice(1);
  if (digits.length === 3 || digits.length === 4) digits = [...digits].map((d) => d + d).join("");
  if (digits.length !== 6 && digits.length !== 8) return null;
  if (digits.length === 8 && digits.slice(6).toLowerCase() !== "ff") return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
  return `${r} ${g} ${b}`;
}

/** `{ channels }` for a plain opaque colour, `{ ref }` for `var(--other)`, else null. */
function readColour(value) {
  const v = value.trim().toLowerCase();
  if (v === "white" || v === "#fff" || v === "#ffffff") return { channels: "255 255 255" };
  if (v === "black" || v === "#000" || v === "#000000") return { channels: "0 0 0" };
  if (/^#[\da-f]{3,8}$/.test(v)) {
    const channels = hexChannels(v);
    return channels ? { channels } : null;
  }
  const rgb = v.match(
    /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*(1|1\.0+|100%)\s*)?\)$/,
  );
  if (rgb) return { channels: `${rgb[1]} ${rgb[2]} ${rgb[3]}` };
  const ref = v.match(/^var\(--([\w-]+)\)$/);
  if (ref) return { ref: ref[1] };
  return null;
}

export default function colorMixFallback() {
  return {
    postcssPlugin: "color-mix-fallback",
    OnceExit(root) {
      // 1. Every definition of each custom property (Tailwind's own @supports twins aside).
      const definitions = new Map();
      root.walkDecls(/^--/, (decl) => {
        if (decl.prop.startsWith(PREFIX)) return;
        if (insideSupports(decl, () => true)) return;
        const name = decl.prop.slice(2);
        if (!definitions.has(name)) definitions.set(name, []);
        definitions.get(name).push({ decl, colour: readColour(decl.value) });
      });

      // 2. A variable is usable when all of its definitions are readable colours.
      const usable = new Map();
      const isUsable = (name, seen = new Set()) => {
        if (usable.has(name)) return usable.get(name);
        if (seen.has(name)) return false;
        seen.add(name);
        const defs = definitions.get(name);
        const ok =
          Boolean(defs?.length) &&
          defs.every(({ colour }) => colour && (colour.channels || isUsable(colour.ref, seen)));
        usable.set(name, ok);
        return ok;
      };

      // 3. Old-browser versions of the mixes; the color-mix() itself stays for current browsers.
      const needed = new Set();
      const convert = (value) => {
        const used = [];
        const out = value.replace(MIX, (whole, colour, name, percent) => {
          if (name) {
            if (!isUsable(name)) return whole;
            used.push(name);
            return `rgb(var(${PREFIX}${name}) / ${percent}%)`;
          }
          const read = readColour(colour);
          return read?.channels ? `rgb(${read.channels} / ${percent}%)` : whole;
        });
        if (out.includes("color-mix(")) return null;
        used.forEach((name) => needed.add(name));
        return out;
      };
      const isMixSupports = (node) =>
        node?.type === "atrule" && node.name === "supports" && node.params.includes("color-mix");

      // Tailwind writes `.x{prop: <full colour>}` and right after it
      // `@supports (color: color-mix(...)) { .x{prop: color-mix(...)} }`: give the first one the
      // translucent colour instead of the full one.
      root.walkAtRules("supports", (atRule) => {
        if (!isMixSupports(atRule)) return;
        atRule.walkDecls((decl) => {
          if (!decl.value.includes("color-mix(") || decl.parent?.type !== "rule") return;
          const { selector, selectors } = decl.parent;
          let fallbackRule = atRule.prev();
          while (fallbackRule && fallbackRule.type === "comment")
            fallbackRule = fallbackRule.prev();
          if (fallbackRule?.type !== "rule") return;
          // The minifier joins the first tint of a colour with the colour itself:
          // `.bg-primary,.bg-primary\/5{…}`. That tint needs a rule of its own.
          const shared = fallbackRule.selector !== selector;
          if (shared && !selectors.every((one) => fallbackRule.selectors.includes(one))) return;
          let fallback;
          fallbackRule.each((node) => {
            if (node.type === "decl" && node.prop === decl.prop) fallback = node;
          });
          const value = fallback && convert(decl.value);
          if (!value) return;
          if (!shared) {
            fallback.value = value;
            return;
          }
          const own = fallbackRule.clone({ selector, nodes: [] });
          own.append(fallback.clone({ value }));
          fallbackRule.after(own);
        });
      });

      // A mix written without that pair (arbitrary values, hand-written CSS) is rewritten in
      // place: the rgb() form is the same colour, so current browsers lose nothing.
      root.walkDecls((decl) => {
        if (!decl.value.includes("color-mix(")) return;
        if (insideSupports(decl, (params) => params.includes("color-mix"))) return;
        const value = convert(decl.value);
        if (value) decl.value = value;
      });

      // 4. Channel companions beside every definition of the variables used above.
      const queue = [...needed];
      const declared = new Set();
      while (queue.length) {
        const name = queue.pop();
        if (declared.has(name)) continue;
        declared.add(name);
        for (const { decl, colour } of definitions.get(name)) {
          const value = colour.channels ?? `var(${PREFIX}${colour.ref})`;
          if (colour.ref) queue.push(colour.ref);
          decl.cloneAfter({ prop: `${PREFIX}${name}`, value });
        }
      }
    },
  };
}
colorMixFallback.postcss = true;
