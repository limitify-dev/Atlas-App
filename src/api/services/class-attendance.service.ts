import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export type ClassStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface MarkableClass {
  sectionId: string;
  sectionName: string;
  gradeName: string;
  gradeCode: string;
  subjectId: string;
  subjectName: string;
  label: string;
}

export interface ClassRosterRow {
  studentId: string;
  displayId: string;
  name: string;
  status: ClassStatus | null;
  remarks: string | null;
}

export const classAttendanceService = {
  async myClasses(): Promise<MarkableClass[]> {
    const res = await apiClient.get<MarkableClass[]>(
      API_ENDPOINTS.classAttendance.myClasses,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async roster(params: {
    sectionId: string;
    subjectId: string;
    date: string;
  }): Promise<ClassRosterRow[]> {
    const res = await apiClient.get<ClassRosterRow[]>(
      API_ENDPOINTS.classAttendance.roster,
      params,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async mark(body: {
    sectionId: string;
    subjectId: string;
    date: string;
    records: { studentId: string; status: ClassStatus }[];
  }): Promise<{ success: number; total: number }> {
    const res = await apiClient.post<{ success: number; total: number }>(
      API_ENDPOINTS.classAttendance.mark,
      body,
    );
    return res.data;
  },
};
