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
  async getExamSchedule(params?: { studentId?: string; limit?: number }) {
    return fetchFirstAvailable(
      ['/parents/exam-schedule', '/parents/exams', '/academics/exams'],
      params,
    );
  },

  async getReportCards(params?: { studentId?: string; limit?: number }) {
    return fetchFirstAvailable(
      ['/parents/report-cards', '/parents/reports', '/academics/report-cards'],
      params,
    );
  },

  async getAwards(params?: { studentId?: string; limit?: number }) {
    return fetchFirstAvailable(['/parents/awards', '/academics/awards'], params);
  },

  async getAssignments(params?: { studentId?: string; limit?: number }) {
    return fetchFirstAvailable(
      ['/parents/assignments', '/academics/assignments', '/assignments'],
      params,
    );
  },
};

