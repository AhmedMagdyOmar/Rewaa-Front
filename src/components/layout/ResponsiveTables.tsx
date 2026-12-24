"use client";

import { useEffect } from "react";

/**
 * Turns every data table into an app-style list on phones/tablets — without touching
 * the tables themselves.
 *
 * It copies each column's header text onto that column's cells as `data-label`
 * and tags the cells with a role (title / select / index / actions). The CSS in
 * globals.css (`table[data-mobile-cards]`, < 1024px) uses those attributes to
 * render each row as a separate card. On desktop nothing changes.
 *
 * Wrappers that exist only to frame the table (a bordered box around a scroll
 * container) are tagged `data-mobile-cards-shell` so the cards can sit directly
 * on the page instead of inside another box.
 *
 * Opt a table out (keep horizontal scroll, e.g. pivot/matrix tables) with
 * `data-mobile-table="scroll"`.
 */

const ACTIONS_HEADER = /^(actions?|الإجراءات|إجراءات|الاجراءات)$/i;
const INDEX_HEADER = /^(#|no\.?|م|الرقم)$/i;

type CellRole = "title" | "select" | "index" | "actions" | "";

function headerLabels(table: HTMLTableElement): string[] | null {
  const headRows = table.tHead?.rows;
  if (!headRows || headRows.length === 0) return null;
  // Multi-row headers (grouped columns) are matrices — leave them as they are.
  if (headRows.length > 1) return null;

  const labels: string[] = [];
  for (const th of Array.from(headRows[0].cells)) {
    const text = (th.textContent ?? "").replace(/\s+/g, " ").trim();
    for (let i = 0; i < Math.max(1, th.colSpan); i++) labels.push(text);
  }
  return labels;
}

/** React attaches its fiber to a DOM node once that node has been hydrated/rendered. */
function isHydrated(el: Element) {
  return Object.keys(el).some((key) => key.startsWith("__reactFiber$"));
}

function hasCheckbox(cell: HTMLTableCellElement) {
  return !!cell.querySelector('[role="checkbox"], input[type="checkbox"]');
}

function isEmptyValue(cell: HTMLTableCellElement) {
  const text = (cell.textContent ?? "").trim();
  return /^[-—–]?$/.test(text) && !cell.querySelector("img, svg, input, button, a, [role]");
}

/** A cell whose own classes place or hide it in the card grid (col-span…, hidden…). */
const OWN_GRID_CLASS = /(^|[\s:])(col-(span|start|end)-|hidden(\s|$))|grid-column/;

/**
 * Tablets lay the plain fields out three per row: the last one gets `data-fill` (how many fields
 * share the final row) so the CSS can widen it over the gap. Rows whose cells place or hide
 * themselves are left alone, since the count would not match what is shown.
 */
function markLastField(row: HTMLTableRowElement) {
  const cells = Array.from(row.cells);
  const fields = cells.filter(
    (cell) => !cell.dataset.cellRole && !cell.hasAttribute("data-cell-empty"),
  );
  const ownLayout = cells.some((cell) => OWN_GRID_CLASS.test(cell.className));
  const rest = ownLayout ? 0 : fields.length % 3;
  const last = fields[fields.length - 1];
  for (const cell of cells) {
    const fill = rest && cell === last ? String(rest) : null;
    if (cell.getAttribute("data-fill") === fill) continue;
    if (fill) cell.setAttribute("data-fill", fill);
    else cell.removeAttribute("data-fill");
  }
}

function labelTable(table: HTMLTableElement) {
  if (table.dataset.mobileTable === "scroll") return;
  const labels = headerLabels(table);
  if (!labels || labels.length < 2) return;

  // The first meaningful column becomes the card title.
  const titleIndex = labels.findIndex((label) => label && !INDEX_HEADER.test(label));

  for (const body of Array.from(table.tBodies)) {
    for (const row of Array.from(body.rows)) {
      let col = 0;
      for (const cell of Array.from(row.cells)) {
        const span = Math.max(1, cell.colSpan);
        if (span > 1) {
          // Full-width rows: empty states, loaders, expanded details.
          cell.dataset.cellRole = "full";
          cell.removeAttribute("data-label");
          col += span;
          continue;
        }

        const label = labels[col] ?? "";
        let role: CellRole = "";
        if (hasCheckbox(cell) && !label) role = "select";
        else if (label && INDEX_HEADER.test(label)) role = "index";
        else if (!label || ACTIONS_HEADER.test(label)) role = "actions";
        else if (col === titleIndex) role = "title";

        if (cell.dataset.label !== label) cell.dataset.label = label;
        if ((cell.dataset.cellRole ?? "") !== role) {
          if (role) cell.dataset.cellRole = role;
          else cell.removeAttribute("data-cell-role");
        }

        // Fields with no value ("—", "-") are dropped from the card to keep it short.
        const empty = !role && isEmptyValue(cell);
        if (empty !== cell.hasAttribute("data-cell-empty")) {
          if (empty) cell.setAttribute("data-cell-empty", "");
          else cell.removeAttribute("data-cell-empty");
        }
        col += span;
      }
      markLastField(row);
    }
  }

  // Up to two ancestors that hold nothing but the table are just its frame.
  let shell = 0;
  let el: HTMLElement | null = table.parentElement;
  while (
    el &&
    shell < 2 &&
    el.childElementCount === 1 &&
    el.tagName === "DIV" &&
    !el.closest("[role=dialog]")
  ) {
    if (!el.hasAttribute("data-mobile-cards-shell")) el.setAttribute("data-mobile-cards-shell", "");
    el = el.parentElement;
    shell++;
  }

  // Cards sit on the page unless the table lives inside a visible box (e.g. a
  // card with a header), where they get some breathing room from its edges.
  const host = el ? getComputedStyle(el) : null;
  const framed =
    !!host &&
    (parseFloat(host.borderTopWidth) > 0 ||
      !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(host.backgroundColor));
  const layout = framed ? "inset" : "page";
  if (table.getAttribute("data-mobile-cards") !== layout)
    table.setAttribute("data-mobile-cards", layout);
}

/** Give up waiting for React to hydrate a table after this long and label it anyway. */
const HYDRATION_TIMEOUT_MS = 10_000;
const PHONE_TABLET_QUERY = "(max-width: 1023.98px)";

function elementOf(node: Node): Element | null {
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
}

/** Does this mutation touch a table (inside one, or adding/removing one)? */
function touchesTable(mutation: MutationRecord) {
  const target = elementOf(mutation.target);
  if (target?.closest("table")) return true;
  for (const node of Array.from(mutation.addedNodes)) {
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as Element;
    if (el.tagName === "TABLE" || el.querySelector("table")) return true;
  }
  return false;
}

export function ResponsiveTables() {
  useEffect(() => {
    const media = window.matchMedia(PHONE_TABLET_QUERY);
    let observer: MutationObserver | null = null;
    let frame = 0;
    let retryTimer = 0;
    let startedAt = 0;

    const run = () => {
      frame = 0;
      const timedOut = performance.now() - startedAt > HYDRATION_TIMEOUT_MS;
      let waitingForHydration = false;
      document.querySelectorAll("table").forEach((table) => {
        // Never touch server-rendered markup React hasn't hydrated yet, or React
        // reports a hydration mismatch. Give up waiting after ~10s and label anyway.
        if (!isHydrated(table) && !timedOut) {
          waitingForHydration = true;
          return;
        }
        labelTable(table);
      });
      if (waitingForHydration && !retryTimer) {
        retryTimer = window.setTimeout(() => {
          retryTimer = 0;
          schedule();
        }, 250);
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(run);
    };

    const stop = () => {
      observer?.disconnect();
      observer = null;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(retryTimer);
      retryTimer = 0;
    };

    const start = () => {
      stop();
      startedAt = performance.now();
      schedule();
      // Tables render/refresh asynchronously (queries, pagination, locale switch).
      // Only react to mutations that involve a table, so unrelated updates (e.g. a
      // ticking countdown) cost nothing.
      observer = new MutationObserver((mutations) => {
        if (mutations.some(touchesTable)) schedule();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    };

    // Desktop widths never use the card layout: do nothing there.
    const sync = () => {
      if (media.matches) start();
      else stop();
    };
    sync();
    media.addEventListener("change", sync);

    return () => {
      media.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return null;
}
