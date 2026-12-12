// Campus gate/check-in attendance (SchoolEntry) — distinct from the
// in-class, per-subject Attendance model that classAttendanceService
// drives. This is "was the student physically on campus today," normally
// recorded by the gate device; these are the manual-override routes a
// teacher/staff/admin uses when a student wasn't caught by the device.

import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export type SchoolEntryStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface SchoolEntryRecord {
  id: string;
  status: SchoolEntryStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInMethod: string | null;
  remarks: string | null;
}

export interface SchoolEntryRosterRow {
  studentId: string;
  displayId: string;
  name: string;
  gender: string;
  section: { id: string; name: string } | null;
  grade: { id: string; name: string; code: string } | null;
  // null = the gate never recorded this student today.
  entry: SchoolEntryRecord | null;
}

export const schoolEntryService = {
  async roster(params: {
    date: string;
    sectionId?: string;
    gradeId?: string;
  }): Promise<SchoolEntryRosterRow[]> {
    const res = await apiClient.get<SchoolEntryRosterRow[]>(
      API_ENDPOINTS.schoolEntry.roster,
      params,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async mark(body: {
    studentId: string;
    date: string;
    status: SchoolEntryStatus;
    checkInAt?: string;
    remarks?: string;
  }): Promise<SchoolEntryRecord> {
    const res = await apiClient.post<SchoolEntryRecord>(
      API_ENDPOINTS.schoolEntry.mark,
      body,
    );
    return res.data;
  },
};
