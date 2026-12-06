import type { QuestionType } from "@/types/exam";
import type { QuestionTypeBackend } from "@/types/api-contracts";

/**
 * Backend semantics (verified in StudentExamAttemptService): both `single_choice` and
 * `multiple_choice` hold options with exactly one correct option, and the student answer
 * is a single option id. The two values are kept distinct so edits never convert one into
 * the other.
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
