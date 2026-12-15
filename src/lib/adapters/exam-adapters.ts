import {
  BackendExam,
  BackendExamAttempt,
  BackendExamComplaint,
  BackendExamSection,
  BackendQuestion,
  QuestionClassificationBackend,
} from "@/types/api-contracts";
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
import {
  ExamDifficultyStatItem,
  ExamStatsData,
  ScoreDistributionBand,
  StudentExamResult,
} from "@/types/exam-stats";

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

/**
 * Calculate live exam statistics and student results from backend exam & attempts
 */
export function mapBackendExamAttemptsToStats(
  exam: Exam,
  attempts: BackendExamAttempt[],
  locale: "ar" | "en" = "ar",
): ExamStatsData {
  const isAr = locale === "ar";
  const passThreshold = exam.passingPercentage || 60;

  // Question counts by difficulty from exam sections
  let easyCount = 0;
  let mediumCount = 0;
  let hardCount = 0;

  if (exam.examSections && exam.examSections.length > 0) {
    exam.examSections.forEach((sec) => {
      sec.questions.forEach((q) => {
        if (q.difficulty === "easy") easyCount++;
        else if (q.difficulty === "medium") mediumCount++;
        else if (q.difficulty === "hard") hardCount++;
      });
    });
  }

  // Calculate difficulty success rates from attempt questions
  let easyCorrect = 0;
  let easyTotal = 0;
  let medCorrect = 0;
  let medTotal = 0;
  let hardCorrect = 0;
  let hardTotal = 0;

  // Transform attempts into StudentExamResult
  const studentResults: StudentExamResult[] = attempts.map((attempt) => {
    const student = attempt.student;
    const fullName =
      student?.full_name || (isAr ? `طالب #${attempt.id}` : `Student #${attempt.id}`);
    const phoneNumber = student?.phone
      ? student.phone_code
        ? `${student.phone_code} ${student.phone}`
        : student.phone
      : "-";

    const score = attempt.score !== null && attempt.score !== undefined ? Number(attempt.score) : 0;
    const totalScore = attempt.max_score ? Number(attempt.max_score) : 0;
    const percentage =
      attempt.percentage !== null && attempt.percentage !== undefined
        ? Math.round(Number(attempt.percentage))
        : totalScore > 0
          ? Math.round((score / totalScore) * 100)
          : 0;

    const passed =
      typeof attempt.is_passed === "boolean" ? attempt.is_passed : percentage >= passThreshold;

    // Accumulate question difficulty stats
    if (attempt.questions && Array.isArray(attempt.questions)) {
      attempt.questions.forEach((q) => {
        const isCorrect =
          q.is_correct === true ||
          (q.awarded_score !== null &&
            q.awarded_score !== undefined &&
            Number(q.awarded_score) >= Number(q.score));
        if (q.difficulty === "easy") {
          easyTotal++;
          if (isCorrect) easyCorrect++;
        } else if (q.difficulty === "medium") {
          medTotal++;
          if (isCorrect) medCorrect++;
        } else if (q.difficulty === "hard") {
          hardTotal++;
          if (isCorrect) hardCorrect++;
        }
      });
    }

    const gpaFormatted = `${((percentage / 100) * 4.0).toFixed(2)} / 4.0`;

    return {
      id: String(attempt.id),
      studentId: String(student?.id || attempt.id),
      fullName,
      image: student?.avatar || undefined,
      phoneNumber,
      gpa: gpaFormatted,
      triesCount: attempt.attempt_number || 1,
      score,
      totalScore,
      percentage,
      passed,
      submittedAt: attempt.submitted_at || attempt.started_at || new Date().toISOString(),
    };
  });

  const totalAttempts = studentResults.length;
  const uniqueStudents = new Set(attempts.map((a) => a.student?.id || a.id)).size;
  const totalStudents = totalAttempts > 0 ? uniqueStudents : exam.numberOfStudents || 0;

  // Completed / graded attempts with valid percentage
  const validResults = studentResults.filter((r) => r.totalScore > 0 || r.score > 0);
  const resultsForStats = validResults.length > 0 ? validResults : studentResults;

  const passedStudentsCount = studentResults.filter((r) => r.passed).length;
  const passRate =
    studentResults.length > 0
      ? Math.round((passedStudentsCount / studentResults.length) * 100)
      : exam.successRate || 0;

  const averagePercentage =
    resultsForStats.length > 0
      ? Math.round(
          resultsForStats.reduce((sum, r) => sum + r.percentage, 0) / resultsForStats.length,
        )
      : 0;

  const percentages = resultsForStats.map((r) => r.percentage);
  const highestPercentage = percentages.length > 0 ? Math.max(...percentages) : 0;
  const highestScorersCount = studentResults.filter(
    (r) => r.percentage === highestPercentage && r.percentage > 0,
  ).length;

  const lowestPercentage = percentages.length > 0 ? Math.min(...percentages) : 0;
  const lowestScorersCount = studentResults.filter(
    (r) => r.percentage === lowestPercentage && percentages.length > 0,
  ).length;

  // Score distribution bands
  const bandBelowLabel = isAr ? `أقل من ${passThreshold}%` : `< ${passThreshold}%`;
  let bandBelowCount = 0;
  let band60_70Count = 0;
  let band70_80Count = 0;
  let band80_90Count = 0;
  let band90_100Count = 0;

  studentResults.forEach((res) => {
    if (res.percentage >= 90) band90_100Count++;
    else if (res.percentage >= 80) band80_90Count++;
    else if (res.percentage >= 70) band70_80Count++;
    else if (res.percentage >= passThreshold) band60_70Count++;
    else bandBelowCount++;
  });

  const scoreDistribution: ScoreDistributionBand[] = [
    {
      range: "90-100%",
      count: band90_100Count,
      isPassing: 90 >= passThreshold,
    },
    {
      range: "80-90%",
      count: band80_90Count,
      isPassing: 80 >= passThreshold,
    },
    {
      range: "70-80%",
      count: band70_80Count,
      isPassing: 70 >= passThreshold,
    },
    {
      range: `${passThreshold}-70%`,
      count: band60_70Count,
      isPassing: true,
    },
    {
      range: bandBelowLabel,
      count: bandBelowCount,
      isPassing: false,
    },
  ];

  const difficultyStats: ExamDifficultyStatItem[] = [
    {
      difficulty: "easy",
      questionCount: easyCount,
      successRate: easyTotal > 0 ? Math.round((easyCorrect / easyTotal) * 100) : 0,
    },
    {
      difficulty: "medium",
      questionCount: mediumCount,
      successRate: medTotal > 0 ? Math.round((medCorrect / medTotal) * 100) : 0,
    },
    {
      difficulty: "hard",
      questionCount: hardCount,
      successRate: hardTotal > 0 ? Math.round((hardCorrect / hardTotal) * 100) : 0,
    },
  ];

  return {
    examId: exam.id,
    totalStudents,
    studentsDeltaPercentage: 0,
    averagePercentage,
    avgDeltaPercentage: 0,
    passRate,
    passedStudentsCount,
    highestPercentage,
    highestScorersCount,
    lowestPercentage,
    lowestScorersCount,
    lastUpdatedAt: new Date().toISOString(),
    scoreDistribution,
    difficultyStats,
    studentResults,
  };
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
