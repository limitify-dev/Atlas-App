// src/api/services/permissions.service.ts

import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';
import {
  Permission,
  PermissionsResponse,
  QueryPermissionsParams,
  CreatePermissionRequest,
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

  // NOTE: the API has no generic PATCH .../status route — approval and
  // rejection are separate POST endpoints, each with its own guard
  // (staff/admin only) and side effects (QR generation, notifications).
  static async approvePermission(id: string, remarks?: string): Promise<Permission> {
    const response = await apiClient.post<Permission>(
      `${API_ENDPOINTS.permissions.base}/${id}/approve`,
      { remarks }
    );
    return response.data;
  }

  static async rejectPermission(id: string, remarks?: string): Promise<Permission> {
    const response = await apiClient.post<Permission>(
      `${API_ENDPOINTS.permissions.base}/${id}/reject`,
      { remarks }
    );
    return response.data;
  }

  static async revokePermission(id: string): Promise<void> {
    await apiClient.delete(`${API_ENDPOINTS.permissions.base}/${id}`);
  }
}
