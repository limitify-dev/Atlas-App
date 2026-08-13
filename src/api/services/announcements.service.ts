import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  imageUrl?: string | null;
  ctaLabel?: string | null;
  ctaType?: string | null;
  ctaUrl?: string | null;
  priority: string;
  audience: string;
  status: string;
  isPinned: boolean;
  publishedAt: string;
  expiresAt?: string | null;
  isRead?: boolean;
  readAt?: string | null;
  publisher?: {
    id: string;
    name: string;
    email: string;
  };
  _count?: {
    recipients: number;
  };
}

export const announcementsService = {
  async getAnnouncements(params?: {
    page?: number;
    limit?: number;
    status?: string;
    audience?: string;
    search?: string;
    priority?: string;
  }) {
    return apiClient.get<{ data: Announcement[]; meta: any }>(API_ENDPOINTS.announcements.base, params);
  },

  async getMyAnnouncements(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    priority?: string;
  }) {
    return apiClient.get<{ data: Announcement[]; meta: any }>(API_ENDPOINTS.announcements.my, params);
  },

  async getStats() {
    return apiClient.get<{ active: number; expired: number; pinned: number; totalViews: number }>(
      API_ENDPOINTS.announcements.stats,
    );
  },

  async markAsRead(id: string) {
    return apiClient.patch(`${API_ENDPOINTS.announcements.base}/${id}/read`);
  },

  async createAnnouncement(dto: {
    title: string;
    content: string;
    audience?: 'ALL' | 'PARENTS' | 'STAFF' | 'STUDENTS';
    priority?: string;
    isPinned?: boolean;
    expiresAt?: string;
    ctaLabel?: string;
    ctaType?: string;
    ctaUrl?: string;
  }) {
    return apiClient.post<Announcement>(API_ENDPOINTS.announcements.base, dto);
  },
};
