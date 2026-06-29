import { apiClient } from '../client';

export type TeacherConsultationSlot = {
  id: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  section?: string | null;
  parentName?: string | null;
  relationship?: string | null;
  date: string;
  startTime: string;
  endTime: string;
  location?: string | null;
  source?: string;
};

export type Assignment = {
  id: string;
  title: string;
  description?: string;
  type: string;
  dueDate: string;
  maxScore?: number;
  status: 'DRAFT' | 'PUBLISHED';
  subjectId?: string;
  sectionId?: string;
};

export const teacherAcademicsService = {
  async getMyConsultationSlots(params?: { date?: string; limit?: number }) {
    const response = await apiClient.get<{
      date?: string | null;
      startTime?: string | null;
      durationMinutes?: number | null;
      location?: string | null;
      items?: TeacherConsultationSlot[];
    }>('/teachers/my-consultation-slots', params);

    return {
      date: response.data?.date || null,
      startTime: response.data?.startTime || null,
      durationMinutes: response.data?.durationMinutes || null,
      location: response.data?.location || null,
      items: Array.isArray(response.data?.items) ? response.data.items : [],
    };
  },

  async createConsultationBooking(data: {
    consultationDate: string;
    startTime: string;
    endTime: string;
    studentId: string;
    teacherId?: string;
    parentId?: string;
    sectionId?: string;
    location?: string;
    notes?: string;
  }) {
    const response = await apiClient.post('/academics/consultations/bookings', data);
    return response.data;
  },

  async getMyAssignments(params?: { sectionId?: string; subjectId?: string; limit?: number }) {
    const response = await apiClient.get<{ items?: Assignment[] }>('/academics/assignments', params);
    return {
      items: Array.isArray(response.data?.items) ? response.data.items : [],
    };
  },
};