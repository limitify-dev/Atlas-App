import { ConductService } from '@/api/services/conduct.service';
import {
  QueryConductParams,
  CreateConductRecordRequest,
  ResolveConductRecordRequest,
  QueryPointsParams,
  AddDeductPointsRequest,
} from '@/types/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

// Conduct Records Hooks
export const useConductRecords = (params?: QueryConductParams) => {
  return useQuery({
    queryKey: ['conductRecords', params],
    queryFn: () => ConductService.getConductRecords(params),
    placeholderData: (previousData) => previousData,
  });
};

export const useConductRecord = (id: string) => {
  return useQuery({
    queryKey: ['conductRecord', id],
    queryFn: () => ConductService.getConductRecord(id),
    placeholderData: (previousData) => previousData,
    enabled: !!id,
  });
};

export const useStudentConductRecords = (
  studentId: string,
  params?: Omit<QueryConductParams, 'studentId'>
) => {
  return useQuery({
    queryKey: ['studentConductRecords', studentId, params],
    queryFn: () => ConductService.getStudentConductRecords(studentId, params),
    placeholderData: (previousData) => previousData,
    enabled: !!studentId,
  });
};

export const useCreateConductRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateConductRecordRequest) =>
      ConductService.createConductRecord(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conductRecords'] });
      queryClient.invalidateQueries({ queryKey: ['studentConductRecords'] });
      queryClient.invalidateQueries({ queryKey: ['studentPoints'] });
    },
  });
};

export const useResolveConductRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: ResolveConductRecordRequest;
    }) => ConductService.resolveConductRecord(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conductRecords'] });
      queryClient.invalidateQueries({ queryKey: ['studentConductRecords'] });
    },
  });
};

export const useDeleteConductRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => ConductService.deleteConductRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conductRecords'] });
      queryClient.invalidateQueries({ queryKey: ['studentConductRecords'] });
    },
  });
};

// Behavior Points Hooks
export const useAllStudentsPoints = (params?: QueryPointsParams) => {
  return useQuery({
    queryKey: ['allStudentsPoints', params],
    queryFn: () => ConductService.getAllStudentsPoints(params),
    placeholderData: (previousData) => previousData,
  });
};

export const useStudentPoints = (studentId: string) => {
  return useQuery({
    queryKey: ['studentPoints', studentId],
    queryFn: () => ConductService.getStudentPoints(studentId),
    placeholderData: (previousData) => previousData,
    enabled: !!studentId,
  });
};

export const useAddPoints = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AddDeductPointsRequest) =>
      ConductService.addPoints(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['studentPoints', variables.studentId] });
      queryClient.invalidateQueries({ queryKey: ['allStudentsPoints'] });
    },
  });
};

export const useDeductPoints = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AddDeductPointsRequest) =>
      ConductService.deductPoints(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['studentPoints', variables.studentId] });
      queryClient.invalidateQueries({ queryKey: ['allStudentsPoints'] });
    },
  });
};

export const useResetStudentPoints = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (studentId: string) =>
      ConductService.resetStudentPoints(studentId),
    onSuccess: (_, studentId) => {
      queryClient.invalidateQueries({ queryKey: ['studentPoints', studentId] });
      queryClient.invalidateQueries({ queryKey: ['allStudentsPoints'] });
    },
  });
};

// Stats Hook
export const useConductStats = () => {
  return useQuery({
    queryKey: ['conductStats'],
    queryFn: () => ConductService.getConductStats(),
    placeholderData: (previousData) => previousData,
  });
};
