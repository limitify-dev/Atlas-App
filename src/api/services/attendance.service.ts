// src/api/services/attendance.service.ts

import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';
import {
  AttendanceResponse,
  AttendanceSummary,
  QueryAttendanceParams,
  CreateAttendanceRequest,
  UpdateAttendanceRequest,
  Attendance,
  AttendanceStatus,
  Classroom,
} from '@/types/api';

/**
 * DTO for marking single attendance (matches backend MarkAttendanceDto)
 */
export interface MarkAttendanceDto {
  studentId: string;
  status: AttendanceStatus;
  isManual: boolean;
  checkInTime?: string;
  remarks?: string;
}

export class AttendanceService {
  static async getStudentAnalytics(
    studentId: string,
    params?: { period?: 'week' | 'month' | 'term' | 'year'; startDate?: string; endDate?: string }
  ): Promise<{
    attendanceRate: number;
    riskLevel?: 'low' | 'medium' | 'high' | 'critical';
    totalDays?: number;
  } | null> {
    const queryParams: Record<string, any> = {};
    if (params?.period) queryParams.period = params.period;
    if (params?.startDate) queryParams.startDate = params.startDate;
    if (params?.endDate) queryParams.endDate = params.endDate;

    const response = await apiClient.get<any>(
      `/attendance/analytics/student/${studentId}`,
      queryParams
    );
    return response.data || null;
  }

  /**
   * Get students grouped by classroom with embedded attendance data
   * Matches the web frontend's approach using /attendance/students endpoint
   */
  static async getStudentsByClassroom(params?: {
    date?: string;
    sectionId?: string;
    gradeId?: string;
  }): Promise<Classroom[]> {
    const queryParams: Record<string, any> = {};
    if (params?.date) queryParams.date = params.date;
    if (params?.sectionId) queryParams.sectionId = params.sectionId;
    if (params?.gradeId) queryParams.gradeId = params.gradeId;

    const response = await apiClient.get<Classroom[]>(
      API_ENDPOINTS.attendance.base,
      queryParams
    );
    return response.data;
  }

  /**
   * Get attendance records with optional filters
   */
  static async listAttendance(params?: QueryAttendanceParams): Promise<AttendanceResponse> {
    const queryParams: Record<string, any> = {};
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) queryParams[key] = value;
      });
    }

    const response = await apiClient.get<Attendance[]>(API_ENDPOINTS.attendance.base, queryParams);

    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 10,
    };
  }

  /**
   * Get attendance records for a specific date (uses /attendance/records endpoint)
   */
  static async getAttendanceByDate(
    date: string,
    params?: { gradeId?: string; sectionId?: string }
  ): Promise<AttendanceResponse> {
    const queryParams: Record<string, any> = { date };
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) queryParams[key] = value;
      });
    }

    // Backend returns { data: Attendance[], total, page, limit }
    const response = await apiClient.get<Attendance[]>(
      API_ENDPOINTS.attendance.records,
      queryParams
    );

    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 100,
    };
  }

  /**
   * Get campus attendance (gate check-in/out) records for the current
   * parent's own children — supports filtering by studentId, sectionId,
   * date, limit. Uses /parents/my-attendance, which reads SchoolEntry (the
   * gate signal), NOT /attendance/records (in-class teacher marking) — a
   * parent's "check-in time" means the gate tap, not a roll call.
   */
  static async getAttendanceRecords(params?: QueryAttendanceParams): Promise<AttendanceResponse> {
    const queryParams: Record<string, any> = {};
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) queryParams[key] = value;
      });
    }

    const response = await apiClient.get<Attendance[]>(API_ENDPOINTS.parents.myAttendance, queryParams);

    return {
      data: response.data,
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 100,
    };
  }

  /**
   * Get attendance summary/statistics
   */
  static async getAttendanceSummary(params?: {
    date?: string;
    gradeId?: string;
    sectionId?: string;
  }): Promise<AttendanceSummary> {
    const queryParams: Record<string, any> = {};
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) queryParams[key] = value;
      });
    }

    const response = await apiClient.get<AttendanceSummary>(
      API_ENDPOINTS.attendance.summary,
      queryParams
    );

    return response.data;
  }

  /**
   * Get a single attendance record
   */
  static async getAttendance(id: string): Promise<Attendance> {
    const response = await apiClient.get<Attendance>(`${API_ENDPOINTS.attendance.base}/${id}`);
    return response.data;
  }

  /**
   * Mark single student attendance (matches backend /attendance/mark)
   */
  static async markAttendance(data: MarkAttendanceDto): Promise<Attendance> {
    const response = await apiClient.post<Attendance>(API_ENDPOINTS.attendance.create, data);
    return response.data;
  }

  /**
   * Mark bulk attendance using /attendance/mark-bulk endpoint
   */
  static async markBulkAttendance(
    records: { studentId: string; status: AttendanceStatus; remarks?: string }[],
    date?: string,
  ): Promise<{ success: number; failed: number }> {
    // Staff marking a classroom for a day = campus school-entry, not in-class.
    const response = await apiClient.post<{ success: number; failed: number }>(
      API_ENDPOINTS.schoolEntry.markBulk,
      { date: date ?? new Date().toISOString().slice(0, 10), records },
    );
    return response.data;
  }

  /**
   * Create bulk attendance records for a date (uses bulk endpoint)
   */
  static async createAttendance(data: CreateAttendanceRequest): Promise<AttendanceResponse> {
    const records = data.records.map((record) => ({
      studentId: record.studentId,
      status: record.status,
      remarks: record.remarks,
    }));

    const response = await this.markBulkAttendance(records, data.date);

    return {
      data: [],
      total: response.success,
      page: 1,
      limit: response.success,
    };
  }

  /**
   * Update a single attendance record
   */
  static async updateAttendance(id: string, data: UpdateAttendanceRequest): Promise<Attendance> {
    const response = await apiClient.patch<Attendance>(
      `${API_ENDPOINTS.attendance.base}/${id}`,
      data
    );
    return response.data;
  }

  /**
   * Update bulk attendance records (uses bulk mark endpoint which handles upsert)
   */
  static async updateBulkAttendance(
    date: string,
    records: UpdateAttendanceRequest[]
  ): Promise<AttendanceResponse> {
    const bulkRecords = records.map((record) => ({
      studentId: record.studentId,
      status: record.status,
      remarks: record.remarks,
    }));

    const response = await this.markBulkAttendance(bulkRecords, date);

    return {
      data: [],
      total: response.success,
      page: 1,
      limit: response.success,
    };
  }

  /**
   * Delete an attendance record
   */
  static async deleteAttendance(id: string): Promise<void> {
    await apiClient.delete(`${API_ENDPOINTS.attendance.base}/${id}`);
  }
}
