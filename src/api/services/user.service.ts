import { apiClient, ApiResponse } from '../client';

export interface UpdateUserDto {
  name?: string;
  email?: string;
  username?: string;
  phone?: string;
  password?: string;
}

export interface PersonSearchResult {
  id: string;
  name: string;
  email?: string | null;
  username: string;
  role: string;
  userType?: string | null;
  avatar?: string | null;
  status: string;
  staff?: { staffRole: string; department?: string | null; photoUrl?: string | null } | null;
  teacher?: { specialization?: string | null; department?: string | null; photoUrl?: string | null } | null;
}

export class UserService {
  /**
   * Search staff and teachers (role=STAFF covers both — userType tells them apart).
   * Used by the admin quick-search on the dashboard.
   */
  static async searchStaffAndTeachers(search: string): Promise<ApiResponse<PersonSearchResult[]>> {
    return apiClient.get('/users', { role: 'STAFF', search });
  }
  /**
   * Update user profile
   */
  static async updateProfile(id: string, data: UpdateUserDto): Promise<ApiResponse<any>> {
    return apiClient.patch(`/users/${id}`, data);
  }

  /**
   * Get user profile
   */
  static async getProfile(id: string): Promise<ApiResponse<any>> {
    return apiClient.get(`/users/${id}`);
  }

  /**
   * Update user avatar
   */
  static async updateAvatar(id: string, uri: string, fileName: string): Promise<ApiResponse<any>> {
    const formData = new FormData();
    // @ts-ignore
    formData.append('file', {
      uri,
      name: fileName,
      type: 'image/jpeg',
    });

    return apiClient.upload(`/users/${id}/avatar`, formData, 'PATCH');
  }
}
