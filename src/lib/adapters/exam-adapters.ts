import {
  BackendExam,
  BackendExamAttempt,
  BackendExamComplaint,
  BackendExamSection,
  ExamStatisticsResponse,
  BackendQuestion,
  QuestionClassificationBackend,
} from "@/types/api-contracts";
import type { ScoreDistributionBand } from "@/types/exam-stats";
import { fromBackendQuestionType } from "@/lib/question-types";
import { ExamComplaint } from "@/types/complaint";
import {
  Exam,
  ExamCategory,
  ExamSection,
  ExamType,
  MCQOption,
  Question,
  QuestionDifficulty,
  QuestionKind,
  QuestionType,
} from "@/types/exam";
/**
 * Map frontend classification to backend classification enum
 */
export function mapFrontendCategoryToBackend(cat: ExamCategory | string): string {
  return cat || "test";
}

/**
 * Map frontend question kind to backend QuestionClassificationBackend
 */
export function mapFrontendKindToBackend(
  kind: QuestionKind | string,
): QuestionClassificationBackend {
  switch (kind) {
    case "practical":
      return "practical_applied";
    case "application-based":
      return "applied";
    case "analytical":
      return "analytical";
    case "oral":
      return "oral";
    case "skill-based":
      return "skill_based";
    case "theoretical":
      return "theoretical";
    default:
      return kind || "theoretical";
  }
}

/**
 * Map backend QuestionClassificationBackend to frontend QuestionKind
 */
export function mapBackendKindToFrontend(backendClassification: string): QuestionKind {
  switch (backendClassification) {
    case "practical_applied":
      return "practical";
    case "applied":
      return "application-based";
    case "analytical":
      return "analytical";
    case "oral":
      return "oral";
    case "skill_based":
      return "skill-based";
    case "theoretical":
      return "theoretical";
    default:
      return backendClassification || "theoretical";
  }
}

/**
 * Map backend classification to frontend ExamCategory
 */
export function mapBackendCategoryToFrontend(backendClassification: string): ExamCategory {
  return backendClassification || "test";
}

/**
 * Map backend Question to frontend Question interface
 */
export function mapBackendQuestionToFrontend(bq: BackendQuestion, locale: string = "ar"): Question {
  const isEn = locale === "en";
  const questionName = isEn ? bq.title.en || bq.title.ar : bq.title.ar || bq.title.en || "";
  const questionContent = bq.body
    ? isEn
      ? bq.body.en || bq.body.ar
      : bq.body.ar || bq.body.en || ""
    : questionName;

  let modelAnswer = "";
  if (bq.type === "true_false") {
    modelAnswer = bq.correct_answer ? "true" : "false";
  } else if (bq.type === "multiple_choice" || bq.type === "single_choice") {
    const correctOpt = bq.options?.find((o) => o.is_correct);
    modelAnswer = correctOpt
      ? String(correctOpt.id)
      : bq.options?.[0]?.id
        ? String(bq.options[0].id)
        : "";
  } else {
    modelAnswer = bq.model_answer
      ? isEn
        ? bq.model_answer.en || bq.model_answer.ar
        : bq.model_answer.ar || bq.model_answer.en || ""
      : "";
  }

  const correctOptionIds =
    bq.type === "multiple_choice" || bq.type === "single_choice"
      ? (bq.options ?? []).filter((o) => o.is_correct).map((o) => String(o.id))
      : undefined;

  const options: MCQOption[] | undefined = bq.options?.map((opt) => ({
    id: String(opt.id),
    text: isEn ? opt.text.en || opt.text.ar : opt.text.ar || opt.text.en || "",
  }));

  const frontendType: QuestionType = fromBackendQuestionType(bq.type);

  const questionKind: QuestionKind = mapBackendKindToFrontend(bq.classification);

  const difficulty: QuestionDifficulty =
    bq.difficulty === "hard" ? "hard" : bq.difficulty === "medium" ? "medium" : "easy";

  const answerExplanation = bq.explanation
    ? isEn
      ? bq.explanation.en || bq.explanation.ar
      : bq.explanation.ar || bq.explanation.en || ""
    : "";

  return {
    id: String(bq.id),
    questionName,
    questionContent,
    modelAnswer,
    correctOptionIds,
    type: frontendType,
    options,
    grade: Number(bq.score) || 1,
    required: true,
    questionType: questionKind,
    difficulty,
    hasAnswerExplanation: Boolean(bq.has_explanation),
    answerExplanation,
    questionTemplateId: bq.question_template_id,
    originalQuestionId: bq.original_question_id,
    isClone: bq.is_clone ?? (bq.question_template_id !== null || bq.original_question_id !== null),
    isPointsEditable:
      bq.is_points_editable ??
      (bq.attempt_answers_count === undefined ? true : bq.attempt_answers_count === 0),
    attemptAnswersCount: bq.attempt_answers_count ?? 0,
  };
}

/**
 * Map backend ExamSection to frontend ExamSection
 */
export function mapBackendSectionToFrontend(
  bs: BackendExamSection,
  locale: string = "ar",
): ExamSection {
  const isEn = locale === "en";
  const title = isEn ? bs.title.en || bs.title.ar : bs.title.ar || bs.title.en || "";
  const subtitle = bs.instructions
    ? isEn
      ? bs.instructions.en || bs.instructions.ar
      : bs.instructions.ar || bs.instructions.en || ""
    : undefined;

  const questions = (bs.questions || []).map((q) => mapBackendQuestionToFrontend(q, locale));

  return {
    id: String(bs.id),
    title,
    subtitle,
    questions,
  };
}

/**
 * Map BackendExam to frontend Exam interface
 */
export function mapBackendExamToFrontend(be: BackendExam, locale: string = "ar"): Exam {
  const isEn = locale === "en";
  const title = isEn ? be.title.en || be.title.ar : be.title.ar || be.title.en || "";
  const description = be.description
    ? isEn
      ? be.description.en || be.description.ar
      : be.description.ar || be.description.en || ""
    : undefined;

  const subject = be.subject
    ? isEn
      ? be.subject.name.en || be.subject.name.ar
      : be.subject.name.ar || be.subject.name.en
    : "";
  const grade = be.educational_stage
    ? isEn
      ? be.educational_stage.name.en || be.educational_stage.name.ar
      : be.educational_stage.name.ar || be.educational_stage.name.en
    : "";
  const teacherName = be.instructor?.full_name || "";

  const category = mapBackendCategoryToFrontend(be.classification);
  const isBankExam = be.scope === "bank" || (!be.course_id && !be.lesson_id && !be.is_standalone);
  const examType: ExamType = isBankExam
    ? "bank"
    : be.is_standalone || be.scope === "general"
      ? "independent"
      : "course-dependent";

  let examSections: ExamSection[] = [];
  if (Array.isArray(be.sections)) {
    examSections = be.sections.map((s) => mapBackendSectionToFrontend(s, locale));
    if (be.questions && be.questions.length > 0) {
      const unsectionedSection: ExamSection = {
        id: "unsectioned-questions-sec",
        title: locale === "ar" ? "الأسئلة العامة (بدون قسم)" : "General Questions (Unsectioned)",
        questions: be.questions.map((q) => mapBackendQuestionToFrontend(q, locale)),
      };
      if (examSections.length === 0) {
        examSections = [
          {
            ...unsectionedSection,
            id: "default-sec",
            title:
              locale === "ar" ? "الفصل الأول - الأسئلة الرئيسية" : "Section 1 - Main Questions",
          },
        ];
      } else {
        examSections.push(unsectionedSection);
      }
    }
  } else if (be.questions && be.questions.length > 0) {
    // If backend returns questions without sections, wrap them in a default section
    examSections = [
      {
        id: "default-sec",
        title: locale === "ar" ? "الفصل الأول - الأسئلة الرئيسية" : "Section 1 - Main Questions",
        questions: be.questions.map((q) => mapBackendQuestionToFrontend(q, locale)),
      },
    ];
  }

  const numberOfQuestions =
    be.questions_count ?? examSections.reduce((acc, sec) => acc + sec.questions.length, 0);

  return {
    id: String(be.id),
    title,
    description,
    subject,
    grade,
    teacherName,
    category,
    examType,
    courseId: be.course_id ? String(be.course_id) : undefined,
    courseTitle: be.course
      ? isEn
        ? be.course.title.en || be.course.title.ar
        : be.course.title.ar || be.course.title.en
      : undefined,
    sectionId: be.course_section_id ? String(be.course_section_id) : undefined,
    lessonId: be.lesson_id ? String(be.lesson_id) : undefined,
    coursesCount: be.course_id ? 1 : 0,

    triesAllowed: be.max_attempts || 1,
    durationMinutes: be.duration_minutes || 30,
    passingPercentage: Number(be.passing_percentage) || 60,
    showModelAnswers: be.show_correct_answers_after_submission ?? true,
    randomizeQuestionsOrder: be.shuffle_questions ?? true,
    randomizeMCQChoices: be.shuffle_answer_options ?? false,

    examSections,
    numberOfQuestions,
    numberOfStudents: be.students_count || 0,
    successRate: be.success_rate || 0,
    timesUsed: be.attempts_count || 0,

    createdAt: be.created_at || new Date().toISOString(),
  };
}

// The API groups scores into fixed intervals independent of an exam's pass mark.
export function scoreDistribution(
  bands: ExamStatisticsResponse["distribution"],
): ScoreDistributionBand[] {
  return [
    { range: "90–100%", count: bands["90_100"] },
    { range: "80–<90%", count: bands["80_89"] },
    { range: "70–<80%", count: bands["70_79"] },
    { range: "50–<70%", count: bands["50_69"] },
    { range: "<50%", count: bands["0_49"] },
  ];
}

/**
 * Maps a BackendExamComplaint to the frontend ExamComplaint model
 */
export function mapBackendComplaintToFrontend(
  complaint: BackendExamComplaint,
  fallbackStudentName: string = "طالب",
): ExamComplaint {
  const student = complaint.student;
  let phoneNumber = "";
  if (student?.phone) {
    phoneNumber = student.phone_code ? `${student.phone_code}${student.phone}` : student.phone;
  }

  return {
    id: String(complaint.id),
    examId: String(complaint.exam_id),
    studentId: student?.id ? String(student.id) : undefined,
    studentName: student?.full_name || fallbackStudentName,
    studentImage: student?.avatar_url || undefined,
    phoneNumber,
    complaintTitle: complaint.body,
    complaintDescription: complaint.body,
    dateOfComplaint: complaint.created_at || new Date().toISOString(),
  };
}

/**
 * Maps a single BackendExamAttempt to the frontend Exam model for student reports and details
 */
export function adaptBackendExamAttemptToExam(
  attempt: BackendExamAttempt,
  locale: string = "ar",
  studentGrade: string = "",
): Exam {
  const score =
    attempt.percentage !== null && attempt.percentage !== undefined
      ? Math.round(Number(attempt.percentage))
      : attempt.score !== null && attempt.score !== undefined && attempt.max_score > 0
        ? Math.round((Number(attempt.score) / Number(attempt.max_score)) * 100)
        : 0;
  const passingPercentage = attempt.exam?.passing_percentage ?? 60;

  return {
    id: String(attempt.id),
    title:
      attempt.exam?.title?.[locale] ||
      attempt.exam?.title?.ar ||
      attempt.exam?.title?.en ||
      (locale === "ar" ? `اختبار #${attempt.exam_id}` : `Exam #${attempt.exam_id}`),
    courseTitle:
      attempt.course?.title?.[locale] ||
      attempt.course?.title?.ar ||
      attempt.course?.title?.en ||
      "",
    subject: "",
    grade: studentGrade || "",
    teacherName: "",
    category: "final",
    examType: "course-dependent",
    triesAllowed: 1,
    durationMinutes: attempt.duration_minutes || 0,
    passingPercentage,
    showModelAnswers: attempt.show_correct_answers ?? false,
    randomizeQuestionsOrder: false,
    randomizeMCQChoices: false,
    examSections: [],
    numberOfQuestions: attempt.result_summary?.questions_count ?? attempt.questions?.length ?? 0,
    numberOfStudents: 1,
    successRate: score,
    score,
    isPassed: attempt.is_passed ?? score >= passingPercentage,
    correctAnswersCount: attempt.result_summary?.correct_answers_count,
    incorrectAnswersCount: attempt.result_summary?.incorrect_answers_count,
    timesUsed: attempt.attempt_number || 1,
    createdAt:
      attempt.submitted_at || attempt.started_at || attempt.created_at || new Date().toISOString(),
  };
}
