import { PermissionService } from '@/api/services/permissions.service';
import { QueryPermissionsParams, CreatePermissionRequest } from '@/types/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export const usePermissions = (params: QueryPermissionsParams) => {
  return useQuery({
    queryKey: ['permissions', params],
    queryFn: () => PermissionService.getPermissions(params),
    placeholderData: (previousData) => previousData,
  });
};

export const usePermission = (id: string) => {
  return useQuery({
    queryKey: ['permission', id],
    queryFn: () => PermissionService.getPermission(id),
    placeholderData: (previousData) => previousData,
    enabled: !!id,
  });
};

export const useCreatePermission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreatePermissionRequest) =>
      PermissionService.createPermission(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
    },
  });
};

export const useApprovePermission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, remarks }: { id: string; remarks?: string }) =>
      PermissionService.approvePermission(id, remarks),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
    },
  });
};

export const useRejectPermission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, remarks }: { id: string; remarks?: string }) =>
      PermissionService.rejectPermission(id, remarks),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
    },
  });
};

export const useRevokePermission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => PermissionService.revokePermission(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
    },
  });
};