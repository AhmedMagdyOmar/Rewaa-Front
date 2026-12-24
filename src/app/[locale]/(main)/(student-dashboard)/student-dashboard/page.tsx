"use client";

import { StudentContinueLearning } from "@/components/dashboard/student/StudentContinueLearning";
import { StudentEnrolledCourses } from "@/components/dashboard/student/StudentEnrolledCourses";
import { StudentGeneralOverview } from "@/components/dashboard/student/StudentGeneralOverview";
import { StudentHeroCover } from "@/components/dashboard/student/StudentHeroCover";
import { StudentHeroProfile } from "@/components/dashboard/student/StudentHeroProfile";
import {
  StudentLatestCourses,
  type CourseRowShare,
} from "@/components/dashboard/student/StudentLatestCourses";
import { StudentPendingPayment } from "@/components/dashboard/student/StudentPendingPayment";
import { StudentTeachersSection } from "@/components/dashboard/student/StudentTeachersSection";
import { useExploreCourses } from "@/hooks/use-explore-courses";
import { useMyCourses } from "@/hooks/use-my-courses";
import { useAuthStore } from "@/lib/stores/auth-store";
import { cn } from "@/lib/utils";

/** How the latest and the enrolled courses divide the row, so that a lone card leaves no gap. */
function shareRow(latest: number, enrolled: number): [CourseRowShare, CourseRowShare] {
  if (latest === 1 && enrolled <= 1) return ["half", "half"];
  if (latest === 1) return ["third", "twoThirds"];
  if (latest > 1 && enrolled === 1) return ["twoThirds", "third"];
  return ["full", "full"];
}

export default function StudentDashboardPage() {
  const storeUser = useAuthStore((s) => s.user);
  const studentName = storeUser?.full_name ?? storeUser?.email ?? undefined;

  // The same request as both sections below, so it is answered from the cache.
  const { data: myCourses } = useMyCourses({ per_page: 4, sort: "latest" });
  const { data: newCourses } = useExploreCourses({ sort: "latest", per_page: 6 });
  const latestCount = newCourses?.courses?.length ?? 0;
  const enrolledCount = myCourses?.courses?.length ?? 0;
  const [latestShare, enrolledShare] = shareRow(latestCount, enrolledCount);
  // No course yet: the new courses speak for themselves, a wide empty box under them says nothing.
  const hideEnrolled = Boolean(myCourses) && enrolledCount === 0 && latestCount > 1;

  return (
    <div className="space-y-8 w-full max-sm:space-y-4">
      {/* 1. Student Hero Profile (bg-primary with avatar & welcome info) */}
      <StudentHeroProfile studentName={studentName} />

      {/* 2. Cover. Laptops: what the student should do next stands beside it, not under it. */}
      <div className="flex flex-col gap-3 sm:gap-5 xl:flex-row">
        <div className="@container min-w-0 xl:flex-1">
          <StudentHeroCover />
        </div>
        {/* 3. Unpaid orders and the lesson to go back to (each only when there is one) */}
        <div className="flex min-w-0 flex-col gap-3 empty:hidden sm:gap-4 xl:w-[calc((100%-2.5rem)/3)] xl:shrink-0">
          <StudentPendingPayment />
          <StudentContinueLearning />
        </div>
      </div>

      {/* 4. Teachers Carousel Section */}
      <StudentTeachersSection />

      {/* 5. Latest courses, above the student's own so the new ones are always seen; then the
          student's courses. With a single one on either side they share a row (see shareRow). */}
      <div
        className={cn(
          "flex flex-col gap-8 max-sm:gap-6",
          latestShare === "half" && "sm:flex-row sm:gap-5",
          latestShare !== "full" && "xl:flex-row xl:gap-5",
        )}
      >
        <StudentLatestCourses share={latestShare} />
        {!hideEnrolled && <StudentEnrolledCourses share={enrolledShare} />}
      </div>

      {/* 6. General Overview */}
      <StudentGeneralOverview />
    </div>
  );
}
