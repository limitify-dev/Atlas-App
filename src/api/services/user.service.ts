import { apiClient, ApiResponse } from '../client';

export interface UpdateUserDto {
  name?: string;
  email?: string;
  username?: string;
  phone?: string;
  password?: string;
}

export class UserService {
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
