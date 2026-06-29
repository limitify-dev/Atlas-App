import { apiClient } from '../client';

export interface AcademicResourceItem {
  id: string;
  title?: string;
  name?: string;
  subject?: string;
  description?: string;
  content?: string;
  details?: string;
  status?: string;
  date?: string;
  dueDate?: string;
  examDate?: string;
  term?: string;
  grade?: string;
  score?: number;
  points?: number;
  studentId?: string;
  studentName?: string;
  [key: string]: unknown;
}

const normalizeList = (payload: any): AcademicResourceItem[] => {
  if (Array.isArray(payload)) return payload as AcademicResourceItem[];
  if (Array.isArray(payload?.data)) return payload.data as AcademicResourceItem[];
  if (Array.isArray(payload?.items)) return payload.items as AcademicResourceItem[];
  if (Array.isArray(payload?.results)) return payload.results as AcademicResourceItem[];
  return [];
};

const fetchFirstAvailable = async (
  endpoints: string[],
  params?: Record<string, any>,
): Promise<AcademicResourceItem[]> => {
  for (const endpoint of endpoints) {
    try {
      const response = await apiClient.get<any>(endpoint, params);
      const rows = normalizeList(response.data);
      if (rows.length > 0) return rows;
    } catch (error: any) {
      // Keep trying alternative endpoints if this one isn't available for current backend.
      if ([400, 403, 404].includes(error?.status)) continue;
    }
  }

  return [];
};

export const academicsService = {
  async createExam(data: {
    title: string;
    description?: string;
    term?: string;
    examDate: string;
    gradeId: string;
    sectionId?: string;
    subjectId?: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  }) {
    const response = await apiClient.post('/academics/exams', data);
    return response.data;
  },

  async listExams(params?: Record<string, unknown>) {
    const response = await apiClient.get('/academics/exams', params);
    return Array.isArray(response.data) ? response.data : [];
  },

  async createAssignment(data: {
    title: string;
    description?: string;
    term?: string;
    dueDate: string;
    gradeId: string;
    sectionId?: string;
    subjectId?: string;
    maxScore?: number;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  }) {
    const response = await apiClient.post('/academics/assignments', data);
    return response.data;
  },

  async upsertAssignmentResults(
    assignmentId: string,
    items: Array<{
      studentId: string;
      score?: number;
      remarks?: string;
      status?: 'PENDING' | 'GRADED' | 'MISSING';
    }>,
  ) {
    const response = await apiClient.post(`/academics/assignments/${assignmentId}/results`, {
      items,
    });
    return response.data;
  },

  async createReportCard(data: {
    studentId: string;
    term: string;
    overallScore?: number;
    grade?: string;
    remarks?: string;
    metadata?: unknown;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  }) {
    const response = await apiClient.post('/academics/report-cards', data);
    return response.data;
  },

  async createConsultationBooking(data: {
    consultationDate: string;
    startTime: string;
    endTime: string;
    studentId: string;
    teacherId: string;
    parentId?: string;
    sectionId?: string;
    location?: string;
    announcementId?: string;
    notes?: string;
    status?: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  }) {
    const response = await apiClient.post('/academics/consultations/bookings', data);
    return response.data;
  },

  async listConsultationBookings(params?: Record<string, unknown>) {
    const response = await apiClient.get('/academics/consultations/bookings', params);
    return Array.isArray(response.data) ? response.data : [];
  },

  async getExamSchedule(params?: { studentId?: string; term?: string; limit?: number }) {
    return fetchFirstAvailable(
      ['/parents/exam-schedule', '/parents/exams', '/academics/exams'],
      params,
    );
  },

  async getReportCards(params?: { studentId?: string; term?: string; limit?: number }) {
    return fetchFirstAvailable(
      ['/parents/report-cards', '/parents/reports', '/academics/report-cards'],
      params,
    );
  },

  async getAwards(params?: { studentId?: string; term?: string; limit?: number }) {
    return fetchFirstAvailable(['/parents/awards', '/academics/awards'], params);
  },

  async getAssignments(params?: { studentId?: string; term?: string; limit?: number }) {
    return fetchFirstAvailable(
      ['/parents/assignments', '/academics/assignments', '/assignments'],
      params,
    );
  },

  async getConsultationSlots(params?: { studentId?: string; term?: string; limit?: number }) {
    const response = await apiClient.get<{
      date?: string | null;
      startTime?: string | null;
      durationMinutes?: number | null;
      location?: string | null;
      items?: AcademicResourceItem[];
    }>('/parents/consultation-slots', params);

    return {
      date: response.data?.date || null,
      startTime: response.data?.startTime || null,
      durationMinutes: response.data?.durationMinutes || null,
      location: response.data?.location || null,
      items: Array.isArray(response.data?.items) ? response.data.items : [],
    };
  },
};
