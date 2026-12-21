import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { myCoursesService } from "@/lib/api/my-courses-service";
import type { MyCoursesFilterParams } from "@/types/api-contracts";

/**
 * Fetch student enrolled courses with filters and pagination.
 *
 * Enrollments can change outside the student's session (teacher/admin enrolls
 * them, an order gets approved), so never serve this list from cache: refetch
 * every time a screen using it mounts and when the student returns to the tab.
 */
export function useMyCourses(filters?: MyCoursesFilterParams) {
  return useQuery({
    queryKey: queryKeys.student.myCourses(filters as Record<string, unknown>),
    queryFn: () => myCoursesService.getMyCourses(filters),
    placeholderData: (previousData) => previousData,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
  });
}
