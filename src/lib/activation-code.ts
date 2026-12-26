/**
 * Activation codes are "PREFIX-XXXX-XXXX": a group prefix of any length, then two blocks of four.
 * The dashes are only for reading: the server finds a code whatever dashes were typed.
 */
const BLOCK = 4;
const USUAL_PREFIX = 2;
export const ACTIVATION_CODE_PARAM = "activate";

const toLatinDigits = (text: string) =>
  text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** Capital Latin letters, digits and dashes; everything else is dropped. */
export function cleanActivationCode(text: string): string {
  return toLatinDigits(text)
    .toUpperCase()
    .replace(/[\u2010-\u2015\u2212_\u0640]/g, "-")
    .replace(/[^A-Z0-9-]/g, "");
}

/** Whether Arabic letters were typed: the keyboard is in Arabic. */
export const hasArabicLetters = (text: string) => /[\u0621-\u063a\u0641-\u064a]/.test(text);

/** How many letters stand before each dash. */
function dashPositions(code: string): number[] {
  const found: number[] = [];
  let letters = 0;
  for (const char of code) {
    if (char !== "-") letters += 1;
    else if (letters > 0 && !found.includes(letters)) found.push(letters);
  }
  return found;
}

export interface TypedCode {
  /** What the field shows. */
  value: string;
  /** Dashes the student typed (or pasted); the others are put in for them. */
  own: number[];
}

/**
 * Puts the dashes in while the student types. The prefix has no fixed length, so it is taken as two
 * letters at first; once more than ten are typed the last eight are the two blocks and the rest is
 * the prefix. A dash the student types says where the prefix ends, and wins over that guess.
 */
export function typeActivationCode(input: string, previous: TypedCode): TypedCode {
  const next = cleanActivationCode(input);
  const letters = next.replace(/-/g, "");
  const oldLetters = previous.value.replace(/-/g, "");
  const dashes = dashPositions(next);

  let own: number[];
  if (letters.length - oldLetters.length > 1 && dashes.length > 0) {
    own = dashes; // pasted with its dashes
  } else {
    const oldDashes = dashPositions(previous.value);
    own = dashes.filter(
      (at) => previous.own.includes(at) || (letters === oldLetters && !oldDashes.includes(at)),
    );
    // The student's own dash where one had already been put in.
    const typedAgain = /--/.test(next) && letters === oldLetters;
    if (typedAgain) {
      const at = next.slice(0, next.indexOf("--")).replace(/-/g, "").length;
      if (!own.includes(at)) own.push(at);
    }
  }
  own.sort((a, b) => a - b);

  const cuts = new Set(own);
  let from = own.at(-1);
  if (from === undefined) {
    from = Math.max(USUAL_PREFIX, letters.length - 2 * BLOCK);
    cuts.add(from);
  }
  for (let at = from + BLOCK; at < letters.length; at += BLOCK) cuts.add(at);

  let value = "";
  [...letters].forEach((char, index) => {
    if (index > 0 && cuts.has(index)) value += "-";
    value += char;
  });
  // A dash at the end stays only when the student typed it.
  if (letters.length > 0 && own.includes(letters.length)) value += "-";
  return { value, own };
}

/** Where the caret goes in `value` so that it stays after the same number of letters. */
export function caretAfterLetters(value: string, letters: number): number {
  if (letters <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < value.length; i += 1) {
    if (value[i] !== "-") seen += 1;
    if (seen === letters) return i + 1;
  }
  return value.length;
}

/**
 * The code inside a scanned QR: the activation link, or the bare code on cards printed before the
 * link was used. Null for any other QR.
 */
export function readScannedCode(text: string): string | null {
  const content = text.trim();
  if (/^https?:\/\//i.test(content)) {
    try {
      return new URL(content).searchParams.get(ACTIVATION_CODE_PARAM)?.trim().toUpperCase() || null;
    } catch {
      return null;
    }
  }
  return /^[A-Z0-9]+(?:-[A-Z0-9]+)+$/i.test(content) && content.length <= 64
    ? content.toUpperCase()
    : null;
}
