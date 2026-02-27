import { StudentService } from "@/api/services/student.service"
import { QueryStudentsParams } from "@/types/api"
import { useQuery, useInfiniteQuery } from "@tanstack/react-query"


export const useStudents = (params?: QueryStudentsParams) => {
    const { search, gradeId, sectionId, gender, page, limit } = params || {}
    return useQuery({
        queryKey: ['students', search, gradeId, sectionId, gender, page, limit],
        queryFn: () => StudentService.listStudents(params!).then(res => res),
        placeholderData: (previousData) => previousData,
    })
}

/**
 * Infinite query hook for students with pagination
 * Use with FlatList onEndReached for infinite scroll
 */
export const useStudentsInfinite = (params?: Omit<QueryStudentsParams, 'page'>) => {
    const { search, gradeId, sectionId, gender, limit = 20 } = params || {}

    return useInfiniteQuery({
        queryKey: ['students', 'infinite', search, gradeId, sectionId, gender, limit],
        queryFn: ({ pageParam = 1 }) =>
            StudentService.listStudents({ ...params, page: pageParam, limit }),
        initialPageParam: 1,
        getNextPageParam: (lastPage) => {
            const totalPages = Math.ceil(lastPage.total / lastPage.limit)
            return lastPage.page < totalPages ? lastPage.page + 1 : undefined
        },
    })
}