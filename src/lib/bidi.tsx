import { Fragment, type ReactNode } from "react";

/**
 * Joins the parts of a one-line caption ("teacher · 12 lessons"). Each part is isolated, so an
 * Arabic name next to English words (or the other way round) keeps its own reading order instead
 * of pulling a neighbouring number across the separator.
 */
export function joinIsolated(
  parts: ReadonlyArray<string | null | undefined | false>,
  separator = " · ",
): ReactNode {
  const items = parts.filter((p): p is string => Boolean(p));
  if (items.length === 0) return null;
  return items.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && separator}
      <bdi>{part}</bdi>
    </Fragment>
  ));
}
