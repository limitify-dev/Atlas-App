// src/api/services/student.service.ts
import { QueryStudentsParams, Student, StudentCardInfo, StudentsResponse } from '@/types/api';
import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export class StudentService {
  static async listStudents(params?: QueryStudentsParams): Promise<StudentsResponse> {
    const queryParams: Record<string, any> = {};

    if (params?.search) queryParams.search = params.search;
    if (params?.gradeId) queryParams.gradeId = params.gradeId;
    if (params?.sectionId) queryParams.sectionId = params.sectionId;
    if (params?.gender) queryParams.gender = params.gender;
    if (params?.page) queryParams.page = params.page;
    if (params?.limit) queryParams.limit = params.limit;

    const response = await apiClient.get<Student[]>(API_ENDPOINTS.students.base, queryParams);

    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 10,
    };
  }
  static async scanStudentCard(token: string): Promise<StudentCardInfo> {
    const response = await apiClient.post<any>(API_ENDPOINTS.students.scanCard, { token });
    return response.data;
  }
  
  static async getStudentById(id: string) {
    const response = await apiClient.get(`${API_ENDPOINTS.students.base}/${id}`);
    return response.data;
  }
}
