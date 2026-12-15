import type { QuestionType } from "@/types/exam";
import type { QuestionTypeBackend } from "@/types/api-contracts";

/**
 * Backend semantics (verified in StudentExamAttemptService): `single_choice` holds options with
 * exactly one correct option and the student answer is a single option id. `multiple_choice`
 * holds options with one or more correct options; the student answer is an array of option ids
 * graded all-or-nothing (legacy attempts stored a single scalar option id, which the API now
 * returns as a one-element array). The two values are kept distinct so edits never convert one
 * into the other.
 */
export function fromBackendQuestionType(type: QuestionTypeBackend | string): QuestionType {
  switch (type) {
    case "single_choice":
      return "single";
    case "multiple_choice":
      return "mcq";
    case "true_false":
      return "true/false";
    default:
      return "text";
  }
}

export function toBackendQuestionType(type: QuestionType): QuestionTypeBackend {
  switch (type) {
    case "single":
      return "single_choice";
    case "mcq":
      return "multiple_choice";
    case "true/false":
      return "true_false";
    default:
      return "essay";
  }
}

/** Question types answered by picking one of the question's options. */
export function isChoiceType(type: QuestionType | string | undefined): boolean {
  return (
    type === "single" || type === "mcq" || type === "single_choice" || type === "multiple_choice"
  );
}

/** i18n key suffix under `types.*` / `questionDialog.types.*` */
export function questionTypeI18nKey(type: QuestionType): "single" | "mcq" | "trueFalse" | "text" {
  if (type === "single") return "single";
  if (type === "mcq") return "mcq";
  if (type === "true/false") return "trueFalse";
  return "text";
}

/** Normalises a stored multiple-choice answer (array of ids, or a legacy scalar id) to an id array. */
export function toOptionIdArray(value: unknown): number[] {
  const list = Array.isArray(value) ? value : value === null || value === undefined ? [] : [value];
  return list.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0);
}

/** True when an exam answer holds nothing (unset, blank text, or an empty selection). */
export function isEmptyAnswer(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}
