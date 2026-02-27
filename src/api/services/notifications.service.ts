import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export interface NotificationItem {
  id: string;
  notificationId: string;
  title?: string | null;
  message?: string | null;
  data?: Record<string, unknown> | null;
  type: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export const notificationsService = {
  async getMyNotifications(params?: { unreadOnly?: boolean; limit?: number }) {
    return apiClient.get<{ notifications: NotificationItem[]; unreadCount: number }>(
      API_ENDPOINTS.notifications.my,
      params,
    );
  },

  async getNotifications(params?: {
    page?: number;
    limit?: number;
    type?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }) {
    return apiClient.get(API_ENDPOINTS.notifications.base, params);
  },

  async getStats() {
    return apiClient.get(API_ENDPOINTS.notifications.stats);
  },

  async createNotification(data: {
    title: string;
    message: string;
    type?: string;
    targetType: 'ALL' | 'TENANT' | 'ROLE' | 'USER_TYPE' | 'USER';
    targetId?: string;
    targetIds?: string[];
    data?: Record<string, unknown>;
  }) {
    return apiClient.post(API_ENDPOINTS.notifications.base, data);
  },

  async markAsRead(id: string) {
    return apiClient.patch(`${API_ENDPOINTS.notifications.base}/${id}/read`);
  },

  async markAllAsRead() {
    return apiClient.patch(API_ENDPOINTS.notifications.readAll);
  },

  async getUnreadCount() {
    return apiClient.get<{ unreadCount: number }>(API_ENDPOINTS.notifications.unreadCount);
  },

  async dismissNotification(id: string) {
    return apiClient.delete(`${API_ENDPOINTS.notifications.base}/${id}/dismiss`);
  },

  async clearAllNotifications() {
    return apiClient.delete(API_ENDPOINTS.notifications.clearAll);
  },
};
