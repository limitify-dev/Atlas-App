// src/api/services/permissions.service.ts

import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';
import {
  Permission,
  PermissionsResponse,
  QueryPermissionsParams,
  CreatePermissionRequest,
  UpdatePermissionStatusRequest,
} from '@/types/api';

export class PermissionService {
  static async getPermissions(params: QueryPermissionsParams): Promise<PermissionsResponse> {
    const queryParams: Record<string, any> = {};
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) queryParams[key] = value;
    });

    const response = await apiClient.get<Permission[]>(
      API_ENDPOINTS.permissions.base,
      queryParams
    );

    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 10,
    };
  }

  static async getPermission(id: string): Promise<Permission> {
    const response = await apiClient.get<Permission>(
      `${API_ENDPOINTS.permissions.base}/${id}`
    );
    return response.data;
  }

  static async createPermission(data: CreatePermissionRequest): Promise<Permission> {
    const response = await apiClient.post<Permission>(
      API_ENDPOINTS.permissions.base,
      data
    );
    return response.data;
  }

  static async updatePermissionStatus(
    id: string,
    data: UpdatePermissionStatusRequest
  ): Promise<Permission> {
    const response = await apiClient.patch<Permission>(
      `${API_ENDPOINTS.permissions.base}/${id}/status`,
      data
    );
    return response.data;
  }

  static async revokePermission(id: string): Promise<void> {
    await apiClient.delete(`${API_ENDPOINTS.permissions.base}/${id}`);
  }
}
