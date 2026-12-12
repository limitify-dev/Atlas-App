import { apiClient } from '../client';

export interface SchoolEventApi {
  id: string;
  title: string;
  description?: string | null;
  eventDate: string;
  endDate?: string | null;
  time?: string | null;
  location?: string | null;
  organizer?: string | null;
  category: 'Academic' | 'Sports' | 'Cultural' | 'Admin';
  gradeTarget?: string | null;
  audience: string;
  thumbnailUrl?: string | null;
  createdAt: string;
}

export interface EventInput {
  title: string;
  description?: string;
  eventDate: string;
  endDate?: string;
  time?: string;
  location?: string;
  organizer?: string;
  category?: string;
  gradeTarget?: string;
  audience?: string;
  thumbnailUrl?: string;
}

export interface MomentApi {
  id: string;
  teacherId: string;
  title: string;
  caption?: string | null;
  sectionId?: string | null;
  classLabel?: string | null;
  photoUrls: string[];
  status: string;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
  teacher: { id: string; name: string; avatar: string | null };
}

export const eventsService = {
  async getEvents(filters?: { from?: string; to?: string; category?: string }) {
    return apiClient.get<SchoolEventApi[]>('/events', filters as any);
  },

  async getUpcomingEvents(limit = 20) {
    return apiClient.get<SchoolEventApi[]>('/events/upcoming', { limit });
  },

  async createEvent(dto: EventInput) {
    return apiClient.post<SchoolEventApi>('/events', dto);
  },

  async updateEvent(id: string, dto: Partial<EventInput>) {
    return apiClient.patch<SchoolEventApi>(`/events/${id}`, dto);
  },

  async deleteEvent(id: string) {
    return apiClient.delete(`/events/${id}`);
  },
};

export const momentsService = {
  async getMoments(filters?: { sectionId?: string; teacherId?: string }) {
    return apiClient.get<MomentApi[]>('/moments', filters as any);
  },

  async createMoment(dto: {
    title: string;
    caption?: string;
    sectionId?: string;
    classLabel?: string;
    photoUrls: string[];
    status?: 'DRAFT' | 'PUBLISHED';
  }) {
    return apiClient.post<MomentApi>('/moments', dto);
  },

  async toggleLike(momentId: string) {
    return apiClient.post<{ liked: boolean }>(`/moments/${momentId}/like`);
  },

  async updateMoment(id: string, dto: { title?: string; caption?: string }) {
    return apiClient.patch<MomentApi>(`/moments/${id}`, dto);
  },

  async deleteMoment(id: string) {
    return apiClient.delete(`/moments/${id}`);
  },
};
