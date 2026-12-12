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

  async createAnnouncement(dto: AnnouncementInput) {
    return apiClient.post<Announcement>(API_ENDPOINTS.announcements.base, dto);
  },

  async updateAnnouncement(id: string, dto: Partial<AnnouncementInput>) {
    return apiClient.patch<Announcement>(`${API_ENDPOINTS.announcements.base}/${id}`, dto);
  },

  async deleteAnnouncement(id: string) {
    return apiClient.delete(`${API_ENDPOINTS.announcements.base}/${id}`);
  },

  async togglePin(id: string, isPinned: boolean) {
    return apiClient.patch<Announcement>(`${API_ENDPOINTS.announcements.base}/${id}/pin`, {
      isPinned,
    });
  },

  /** Upload a banner image (field `file`, ≤8 MB, png/jpeg/webp); returns its URL. */
  async uploadImage(image: { uri: string; name?: string | null; mimeType?: string | null }) {
    const formData = new FormData();
    const name = image.name || image.uri.split('/').pop() || 'banner.jpg';
    // @ts-ignore — RN FormData file shape
    formData.append('file', { uri: image.uri, name, type: image.mimeType || 'image/jpeg' });
    const res = await apiClient.upload<{ url?: string; imageUrl?: string } | string>(
      `${API_ENDPOINTS.announcements.base}/upload-image`,
      formData,
    );
    const payload: any = res.data;
    const url = typeof payload === 'string' ? payload : (payload?.url ?? payload?.imageUrl);
    if (!url) throw new Error('Image upload failed. Please try again.');
    return url as string;
  },
};

export type AnnouncementAudience = 'ALL' | 'PARENTS' | 'STAFF' | 'TEACHERS' | 'STUDENTS';

export interface AnnouncementInput {
  title: string;
  content: string;
  audience?: AnnouncementAudience;
  priority?: string;
  isPinned?: boolean;
  expiresAt?: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaType?: string;
  ctaUrl?: string;
  status?: string;
}
