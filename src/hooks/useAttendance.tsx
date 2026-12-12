import { AttendanceService, MarkAttendanceDto } from '@/api/services/attendance.service';
import {
    QueryAttendanceParams,
    CreateAttendanceRequest,
    UpdateAttendanceRequest,
    AttendanceStatus,
} from '@/types/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export const useAttendance = (params: QueryAttendanceParams) => {
    return useQuery({
        queryKey: ['attendance', params],
        queryFn: () => AttendanceService.listAttendance(params),
        placeholderData: (previousData) => previousData,
    });
};

export const useAttendanceByDate = (
    date: string,
    params?: { gradeId?: string; sectionId?: string }
) => {
    return useQuery({
        queryKey: ['attendance', 'byDate', date, params],
        queryFn: () => AttendanceService.getAttendanceByDate(date, params),
        placeholderData: (previousData) => previousData,
        enabled: !!date,
    });
};

/**
 * Fetch students grouped by classroom with embedded attendance data
 * Aligns with web frontend's approach using /attendance/students endpoint
 */
export const useStudentsByClassroom = (params: {
    date?: string;
    sectionId?: string;
    gradeId?: string;
}) => {
    return useQuery({
        queryKey: ['attendance', 'students-by-classroom', params],
        queryFn: () => AttendanceService.getStudentsByClassroom(params),
        placeholderData: (previousData) => previousData,
        enabled: !!params.date,
    });
};

export const useAttendanceSummary = (params?: {
    date?: string;
    gradeId?: string;
    sectionId?: string;
}) => {
    return useQuery({
        queryKey: ['attendance', 'summary', params],
        queryFn: () => AttendanceService.getAttendanceSummary(params),
        placeholderData: (previousData) => previousData,
    });
};

export const useAttendanceRecord = (id: string) => {
    return useQuery({
        queryKey: ['attendance', id],
        queryFn: () => AttendanceService.getAttendance(id),
        placeholderData: (previousData) => previousData,
        enabled: !!id,
    });
};

export const useMarkAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: MarkAttendanceDto) =>
            AttendanceService.markAttendance(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
    });
};

export const useMarkBulkAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            records,
            date,
        }: {
            records: Array<{ studentId: string; status: AttendanceStatus; remarks?: string }>;
            date?: string;
        }) => AttendanceService.markBulkAttendance(records, date),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
    });
};

export const useCreateAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: CreateAttendanceRequest) =>
            AttendanceService.createAttendance(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
    });
};

export const useUpdateAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateAttendanceRequest }) =>
            AttendanceService.updateAttendance(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
    });
};

export const useUpdateBulkAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            date,
            records,
        }: {
            date: string;
            records: UpdateAttendanceRequest[];
        }) => AttendanceService.updateBulkAttendance(date, records),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
    });
};

export const useDeleteAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => AttendanceService.deleteAttendance(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['attendance'] });
        },
    });
};
