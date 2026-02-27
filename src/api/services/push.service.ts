import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export const pushService = {
  async registerToken(token: string, platform: 'EXPO' | 'FCM_WEB' = 'EXPO') {
    return apiClient.post(API_ENDPOINTS.push.register, { token, platform });
  },
};
