import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';
import {
  ConductRecord,
  ConductRecordsResponse,
  QueryConductParams,
  CreateConductRecordRequest,
  ResolveConductRecordRequest,
  StudentPoints,
  StudentPointsResponse,
  QueryPointsParams,
  AddDeductPointsRequest,
  ConductStats,
} from '@/types/api';

export const ConductService = {
  // Conduct Records
  async getConductRecords(
    params?: QueryConductParams
  ): Promise<ConductRecordsResponse> {
    // apiClient already unwraps the `{data, total, page, limit}` envelope
    // into `response.{data,total,page,limit}` — re-nesting here (rather
    // than returning `response.data`, which is just the array) keeps the
    // declared ConductRecordsResponse shape honest.
    const response = await apiClient.get<ConductRecord[]>(
      API_ENDPOINTS.conduct.records,
      params
    );
    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || (response.data?.length ?? 0),
    };
  },

  async getConductRecord(id: string): Promise<ConductRecord> {
    const response = await apiClient.get<ConductRecord>(
      `${API_ENDPOINTS.conduct.records}/${id}`
    );
    return response.data;
  },

  async getStudentConductRecords(
    studentId: string,
    params?: Omit<QueryConductParams, 'studentId'>
  ): Promise<ConductRecordsResponse> {
    const response = await apiClient.get<ConductRecord[]>(
      API_ENDPOINTS.conduct.records,
      { ...params, studentId }
    );
    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || (response.data?.length ?? 0),
    };
  },

  async createConductRecord(
    data: CreateConductRecordRequest
  ): Promise<ConductRecord> {
    const response = await apiClient.post<ConductRecord>(
      API_ENDPOINTS.conduct.records,
      data
    );
    return response.data;
  },

  async resolveConductRecord(
    id: string,
    data: ResolveConductRecordRequest
  ): Promise<ConductRecord> {
    const response = await apiClient.put<ConductRecord>(
      `${API_ENDPOINTS.conduct.records}/${id}/resolve`,
      data
    );
    return response.data;
  },

  async deleteConductRecord(id: string): Promise<void> {
    await apiClient.delete(`${API_ENDPOINTS.conduct.records}/${id}`);
  },

  // Behavior Points
  async getAllStudentsPoints(
    params?: QueryPointsParams
  ): Promise<StudentPointsResponse> {
    const response = await apiClient.get<StudentPoints[]>(
      API_ENDPOINTS.conduct.points,
      params
    );
    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || (response.data?.length ?? 0),
    };
  },

  async getStudentPoints(studentId: string): Promise<StudentPoints> {
    const response = await apiClient.get<StudentPoints>(
      `${API_ENDPOINTS.conduct.points}/student/${studentId}`
    );
    return response.data;
  },

  async addPoints(data: AddDeductPointsRequest): Promise<StudentPoints> {
    const response = await apiClient.post<StudentPoints>(
      `${API_ENDPOINTS.conduct.points}/add`,
      data
    );
    return response.data;
  },

  async deductPoints(data: AddDeductPointsRequest): Promise<StudentPoints> {
    const response = await apiClient.post<StudentPoints>(
      `${API_ENDPOINTS.conduct.points}/deduct`,
      data
    );
    return response.data;
  },

  async resetStudentPoints(studentId: string): Promise<StudentPoints> {
    const response = await apiClient.post<StudentPoints>(
      `${API_ENDPOINTS.conduct.points}/reset/${studentId}`
    );
    return response.data;
  },

  // Stats
  async getConductStats(): Promise<ConductStats> {
    const response = await apiClient.get<ConductStats>(
      API_ENDPOINTS.conduct.stats
    );
    return response.data;
  },
};
