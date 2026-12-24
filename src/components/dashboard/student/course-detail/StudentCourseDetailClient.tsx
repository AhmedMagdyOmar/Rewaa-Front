/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { saveLastLesson } from "@/lib/last-lesson";
import { useAuthStore } from "@/lib/stores/auth-store";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentCourseContent } from "@/hooks/use-student-course-content";
import { useStudentCourseDetail } from "@/hooks/use-student-course-detail";
import { useStudentEnroll } from "@/hooks/use-student-enroll";
import { useStudentLessonDetail, useToggleLessonCompletion } from "@/hooks/use-student-lesson";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useHideSupportWhatsApp } from "@/lib/support-whatsapp-visibility";
import {
  BackendCourseContentSection,
  BackendCourseContentSectionLesson,
  BackendCourseContentSectionLessonExam,
} from "@/types/api-contracts";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import * as React from "react";
import { toast } from "sonner";
import { StudentCourseContentSidebar } from "./StudentCourseContentSidebar";
import { StudentCourseLessonView } from "./StudentCourseLessonView";
import { StudentCourseMainView } from "./StudentCourseMainView";
import { StudentCoursePreviewView } from "./StudentCoursePreviewView";
import { StudentLockedSectionDialog } from "./StudentLockedSectionDialog";

interface StudentCourseDetailClientProps {
  courseId: string;
}

export function StudentCourseDetailClient({ courseId }: StudentCourseDetailClientProps) {
  const locale = useLocale();
  const tPreview = useTranslations("studentDashboard.coursePreview");
  const tDetails = useTranslations("studentDashboard.courseDetails");
  // Phones/tablets: the floating WhatsApp button would sit over the lessons while studying.
  const isMobile = useIsMobile();
  useHideSupportWhatsApp(isMobile);

  // React Query for live backend course details
  const {
    data: backendCourse,
    isLoading: isDetailsLoading,
    error: detailsError,
    refetch: refetchCourseDetails,
  } = useStudentCourseDetail(courseId);

  // Active enrollment & expiration state
  const isEnrolled = Boolean(backendCourse?.is_enrolled);
  const expiresAt = backendCourse?.enrollment?.expires_at;

  // Track real-time expiration without requiring manual page reload
  const parseExpiryTimestamp = (val?: string | null): number | null => {
    if (!val) return null;
    const iso = val.includes("T") || val.endsWith("Z") ? val : val.replace(" ", "T") + "Z";
    const t = new Date(iso).getTime();
    if (!isNaN(t)) return t;
    const fallback = new Date(val).getTime();
    return isNaN(fallback) ? null : fallback;
  };

  const [isExpiredLocally, setIsExpiredLocally] = React.useState(false);

  React.useEffect(() => {
    if (!isEnrolled || !expiresAt) {
      setIsExpiredLocally(false);
      return;
    }

    const expiryTime = parseExpiryTimestamp(expiresAt);
    if (!expiryTime) {
      setIsExpiredLocally(false);
      return;
    }

    const remainingMs = expiryTime - Date.now();
    if (remainingMs <= 0) {
      setIsExpiredLocally(true);
      return;
    }

    setIsExpiredLocally(false);

    // setTimeout delay exceeds 32-bit signed integer (approx 24.8 days) → do not schedule immediately
    const MAX_32_BIT_INT = 2147483647;
    if (remainingMs > MAX_32_BIT_INT) {
      return;
    }

    // Set a timer to trigger exactly when validity runs out
    const timer = setTimeout(() => {
      setIsExpiredLocally(true);
      toast.error(tDetails("expired.title") || "Course access expired");
      refetchCourseDetails();
    }, remainingMs);

    return () => clearTimeout(timer);
  }, [isEnrolled, expiresAt, refetchCourseDetails, tDetails]);

  // React Query for live course syllabus tree (only enabled when enrolled and not expired)
  const isCurrentlyActive = isEnrolled && !isExpiredLocally;
  const {
    data: backendContent,
    isLoading: isContentLoading,
    refetch: refetchCourseContent,
  } = useStudentCourseContent(courseId, isCurrentlyActive);

  // React Query mutation for enrollment / checkout order creation
  const enrollMutation = useStudentEnroll();

  const [selectedLessonId, setSelectedLessonId] = React.useState<number | null>(null);
  const [lockedModalOpen, setLockedModalOpen] = React.useState(false);
  const [lockedSectionData, setLockedSectionData] = React.useState<{
    section: BackendCourseContentSection | null;
    requiredExam?: BackendCourseContentSectionLessonExam | null;
  }>({ section: null });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);

  // Force refetch on mount to ensure fresh unlocked status if coming back from an exam
  React.useEffect(() => {
    if (isCurrentlyActive) {
      refetchCourseContent();
      refetchCourseDetails();
    }
  }, [isCurrentlyActive, refetchCourseContent, refetchCourseDetails]);

  // React Query for active selected lesson
  const { data: activeLesson, isLoading: isLessonLoading } = useStudentLessonDetail(
    courseId,
    selectedLessonId,
    Boolean(selectedLessonId && isCurrentlyActive),
  );

  // Mutation to toggle lesson completion
  const toggleCompletionMutation = useToggleLessonCompletion(courseId);

  // Flattened lessons list from content tree for Previous / Next navigation
  const flatLessons: BackendCourseContentSectionLesson[] = React.useMemo(() => {
    if (!backendContent?.sections) return [];
    return backendContent.sections.flatMap((s) => s.lessons || []);
  }, [backendContent]);

  // Deep link from the exams page: /courses/{id}?lesson={lessonId}
  const deepLinkApplied = React.useRef(false);
  React.useEffect(() => {
    if (deepLinkApplied.current || !isCurrentlyActive || flatLessons.length === 0) return;
    deepLinkApplied.current = true;
    const raw = new URLSearchParams(window.location.search).get("lesson");
    const id = raw ? Number(raw) : NaN;
    const target = flatLessons.find((l) => l.id === id);
    if (target && !target.is_locked) setSelectedLessonId(target.id);
  }, [isCurrentlyActive, flatLessons]);

  // Remembered for the home page's "continue where you left off".
  const userId = useAuthStore((s) => s.user?.id);
  React.useEffect(() => {
    if (selectedLessonId && isCurrentlyActive) {
      saveLastLesson(userId, { courseId: Number(courseId), lessonId: selectedLessonId });
    }
  }, [userId, courseId, selectedLessonId, isCurrentlyActive]);

  const currentLessonIndex = flatLessons.findIndex((l) => l.id === selectedLessonId);
  const hasPreviousLesson = currentLessonIndex > 0;
  const hasNextLesson = currentLessonIndex !== -1 && currentLessonIndex < flatLessons.length - 1;

  const isNextLessonLocked = React.useMemo(() => {
    if (!hasNextLesson) return false;
    const nextLesson = flatLessons[currentLessonIndex + 1];
    return Boolean(nextLesson?.is_locked);
  }, [hasNextLesson, flatLessons, currentLessonIndex]);

  // Current lesson completed state
  const isCurrentLessonCompleted = React.useMemo(() => {
    if (!selectedLessonId) return false;
    const item = flatLessons.find((l) => l.id === selectedLessonId);
    return Boolean(item?.is_completed);
  }, [flatLessons, selectedLessonId]);

  const router = useRouter();

  // Handle Enrollment Action via backend order creation
  const handleEnroll = (targetCourseId: number) => {
    const payload: { course_ids: number[] } = {
      course_ids: [targetCourseId],
    };

    enrollMutation.mutate(payload, {
      onSuccess: async (data) => {
        if (data?.order?.status === "paid") {
          toast.success(tPreview("enrollSuccess"));
          await refetchCourseDetails();
          await refetchCourseContent();
        } else if (data?.order?.id) {
          router.push(`/student-dashboard/orders/${data.order.id}`);
        } else {
          toast.success(tPreview("enrollSuccess"));
          await refetchCourseDetails();
          await refetchCourseContent();
        }
      },
    });
  };

  const handleSelectLesson = (lessonId: number | null) => {
    setSelectedLessonId(lessonId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNextLesson = () => {
    if (hasNextLesson) {
      const nextLesson = flatLessons[currentLessonIndex + 1];
      if (nextLesson && !nextLesson.is_locked) {
        handleSelectLesson(nextLesson.id);
      }
    }
  };

  const handlePreviousLesson = () => {
    if (hasPreviousLesson) {
      const prevLesson = flatLessons[currentLessonIndex - 1];
      if (prevLesson) {
        handleSelectLesson(prevLesson.id);
      }
    }
  };

  const handleAttemptLockedLesson = (
    section: BackendCourseContentSection,
    requiredExam?: BackendCourseContentSectionLessonExam | null,
  ) => {
    setLockedSectionData({
      section,
      requiredExam,
    });
    setLockedModalOpen(true);
  };

  const handleToggleCompletion = (lessonId: number) => {
    const item = flatLessons.find((l) => l.id === lessonId);
    const newStatus = !item?.is_completed;
    toggleCompletionMutation.mutate({
      lessonId,
      isCompleted: newStatus,
    });
  };

  if (isDetailsLoading || (isEnrolled && isContentLoading)) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        <div className="lg:col-span-8 space-y-4">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <div className="lg:col-span-4 space-y-4">
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  // If backend found the course and student is NOT enrolled OR access has expired → render preview / renewal
  if (backendCourse && (!backendCourse.is_enrolled || isExpiredLocally)) {
    return (
      <div className="space-y-6">
        {isExpiredLocally && (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-5 text-destructive flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-bold text-base md:text-lg">{tDetails("expired.title")}</h3>
              <p className="text-sm opacity-90">{tDetails("expired.description")}</p>
            </div>
            <button
              onClick={() => handleEnroll(backendCourse.id)}
              disabled={enrollMutation.isPending}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-destructive text-destructive-foreground px-5 py-2.5 text-sm font-semibold shadow hover:bg-destructive/90 transition-colors shrink-0 disabled:opacity-50"
            >
              {tDetails("expired.renewButton")}
            </button>
          </div>
        )}
        <StudentCoursePreviewView
          course={backendCourse}
          onEnroll={handleEnroll}
          isEnrolling={enrollMutation.isPending}
        />
      </div>
    );
  }

  // Fallback for not found or error
  if (!backendCourse && detailsError) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-card rounded-2xl border border-dashed border-border/80 space-y-4 my-8">
        <h2 className="text-xl font-bold text-foreground">
          {locale === "ar" ? "الدورة غير متوفرة" : "Course not found"}
        </h2>
        <p className="text-sm text-muted-foreground max-w-md">
          {locale === "ar"
            ? "عذراً، هذه الدورة غير متوفرة أو لم يتم نشرها بعد."
            : "Sorry, this course is not available or hasn't been published yet."}
        </p>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CASE 2: STUDENT IS ENROLLED IN THE COURSE (Active Learning Dashboard View)
  // ═══════════════════════════════════════════════════════════════════════════
  if (!backendCourse) {
    return null;
  }

  return (
    <div className="w-full space-y-6">
      {/* 2-Column Responsive Workspace Grid. Small laptops (lg–xl, sidebar open): the lesson/overview
          gets the full width and the content list follows it, as on tablets. */}
      <div
        className={cn(
          "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
          // Laptops/desktops: a content list of fixed, readable width beside a fluid lesson/overview.
          isSidebarCollapsed
            ? "xl:grid-cols-[4.5rem_minmax(0,1fr)]"
            : "xl:grid-cols-[22rem_minmax(0,1fr)] 2xl:grid-cols-[25rem_minmax(0,1fr)]",
        )}
      >
        {/* Sidebar: Course Content Navigation */}
        <aside className="order-2 xl:order-1 xl:sticky xl:top-20 max-h-none xl:max-h-[calc(100vh-6rem)] flex flex-col transition-all duration-300 lg:col-span-12 xl:col-span-1">
          {backendContent && (
            <StudentCourseContentSidebar
              content={backendContent}
              selectedLessonId={selectedLessonId}
              onSelectLesson={handleSelectLesson}
              onToggleLessonCompletion={handleToggleCompletion}
              onAttemptLockedLesson={handleAttemptLockedLesson}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            />
          )}
        </aside>

        {/* Main Content Workspace: Course Details OR Active Lesson */}
        {/* Phones/tablets: the overview sections interleave with the content list (see StudentCourseMainView). */}
        <main className="order-1 xl:order-2 space-y-6 transition-all duration-300 max-lg:contents lg:col-span-12 xl:col-span-1">
          {selectedLessonId && isLessonLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-20 w-full rounded-2xl" />
              <Skeleton className="aspect-video w-full rounded-2xl" />
              <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
          ) : selectedLessonId && activeLesson && backendContent ? (
            <StudentCourseLessonView
              lesson={activeLesson}
              content={backendContent}
              isCompleted={isCurrentLessonCompleted}
              onToggleCompletion={handleToggleCompletion}
              isTogglingCompletion={toggleCompletionMutation.isPending}
              onSelectLesson={handleSelectLesson}
              onNextLesson={handleNextLesson}
              onPreviousLesson={handlePreviousLesson}
              hasNextLesson={hasNextLesson}
              hasPreviousLesson={hasPreviousLesson}
              isNextLessonLocked={isNextLessonLocked}
            />
          ) : (
            <StudentCourseMainView
              course={backendCourse}
              content={backendContent}
              onSelectLesson={handleSelectLesson}
            />
          )}
        </main>
      </div>

      {/* Locked Section Dialog */}
      <StudentLockedSectionDialog
        open={lockedModalOpen}
        onOpenChange={setLockedModalOpen}
        lockedSection={lockedSectionData.section}
        requiredExam={lockedSectionData.requiredExam}
      />
    </div>
  );
}
