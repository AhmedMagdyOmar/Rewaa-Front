// ─── Question Entity (standalone — future question-bank CRUD pages) ───────────

export type QuestionType = "single" | "mcq" | "text" | "true/false";

export type QuestionKind =
  | "theoretical"
  | "practical"
  | "practical_applied"
  | "applied"
  | "application-based"
  | "analytical"
  | "oral"
  | "skill-based"
  | "skill_based"
  | string;

export type QuestionDifficulty = "easy" | "medium" | "hard";

export interface MCQOption {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  questionName: string; // short label / title
  questionContent: string; // full markdown body
  modelAnswer: string;
  /** Ids of every correct option (choice types). "mcq" may have several, "single" exactly one. */
  correctOptionIds?: string[];
  type: QuestionType;
  options?: MCQOption[]; // only for choice types ("single" | "mcq")
  grade: number; // points awarded
  hint?: string;
  required: boolean; // default true
  questionType: QuestionKind;
  difficulty: QuestionDifficulty;
  hasAnswerExplanation: boolean; // default false
  answerExplanation?: string;
  questionTemplateId?: number | null;
  originalQuestionId?: number | null;
  isClone?: boolean;
  isPointsEditable?: boolean;
  attemptAnswersCount?: number;
}

// ─── ExamSection ──────────────────────────────────────────────────────────────

export interface ExamSection {
  id: string;
  title: string;
  subtitle?: string;
  questions: Question[];
}

// ─── Exam Entity ──────────────────────────────────────────────────────────────

export type ExamCategory =
  | "final"
  | "midterm"
  | "test"
  | "coursework"
  | "comprehensive"
  | "unit"
  | "quiz"
  | "placement"
  | string;

export type ExamType = "independent" | "course-dependent" | "bank";

export interface Exam {
  // ── Identifiers & linking ─────────────────────────────────────────────────
  id: string;
  title: string;
  description?: string; // Markdown — not shown in list page
  subject: string;
  grade: string;
  teacherName: string;
  category: ExamCategory;
  examType: ExamType;
  courseId?: string; // FK → Course.id
  courseTitle?: string; // denormalized
  sectionId?: string; // FK → CourseSection.id
  lessonId?: string; // FK → Lesson.id for fast display
  coursesCount?: number; // how many courses include this exam (from backend)

  // ── Settings (not shown in list page) ────────────────────────────────────
  triesAllowed: number; // default 1
  durationMinutes: number;
  passingPercentage: number; // 0–100
  showModelAnswers: boolean;
  randomizeQuestionsOrder: boolean;
  randomizeMCQChoices: boolean;

  // ── Content ───────────────────────────────────────────────────────────────
  examSections: ExamSection[];

  // ── Stats (shown in list page) ────────────────────────────────────────────
  numberOfQuestions: number; // denormalized count for fast display
  numberOfStudents: number;
  successRate: number; // 0–100
  score?: number; // student-specific attempt score percentage (0-100)
  isPassed?: boolean;
  correctAnswersCount?: number;
  incorrectAnswersCount?: number;
  timesUsed: number;

  // ── Dates ─────────────────────────────────────────────────────────────────
  createdAt: string; // ISO date string
}
