/**
 * API Types
 * TypeScript interfaces for API requests and responses
 */

/**
 * Authentication Types
 */
export interface SignInRequest {
  identifier: string;
  password: string;
}

export interface SignInResponse {
  accessToken: string;
  refreshToken?: string;
  user: User;
}

/**
 * User Types
 */
export interface User {
  id: string;
  tenantId: string | null;
  email: string;
  name: string;
  username: string;
  phone: string | null;
  avatar: string | null;
  role: string;
  userType: string;
  staffRole?: string | null;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
  lastLoginAt?: Date | null;
  timezone?: string;
  schoolName?: string;
  schoolLogo?: string | null;
  brandColor?: string;
}

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type Status = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'SUSPENDED';

export interface Student {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string;
  gender: Gender;
  nationality: string | null;
  address: string | null;
  bloodGroup: string | null;
  rollNumber: string | null;
  admissionDate: string;
  photoUrl: string | null;
  status: Status;
  grade: {
    id: string;
    name: string;
    level: number;
    educationLevel: string;
    code: string;
  };
  section: {
    id: string;
    name: string;
  };
  parents: Parent[];
  card?: {
    id: string;
    cardNumber: string;
    status: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentsResponse {
  data: Student[];
  total: number;
  page: number;
  limit: number;
}

export interface Parent {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  relationship: string | null;
  occupation: string | null;
  isPrimary: boolean;
}

export interface QueryStudentsParams {
  search?: string;
  gradeId?: string;
  sectionId?: string;
  gender?: Gender;
  page?: number;
  limit?: number;
}

/**
 * Attendance Types
 */
export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED' | 'NONE';
export type EducationLevel = 'ORDINARY' | 'ADVANCED' | 'PRIMARY' | 'NURSERY';

/**
 * Student with embedded attendance data (from /attendance/students endpoint)
 */
export interface StudentWithAttendance {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  rollNumber: string | null;
  photoUrl: string | null;
  attendance: {
    id: string;
    status: AttendanceStatus;
    remarks: string | null;
    checkInTime: string | null;
    checkOutTime: string | null;
    createdAt: string;
  } | null;
  card: {
    id: string;
    cardNumber: string;
    status: string;
  } | null;
  justCheckedIn?: boolean;
  // Added for display context (populated from classroom data)
  grade?: {
    id: string;
    name: string;
    code?: string;
    educationLevel: EducationLevel;
  };
  section?: {
    id: string;
    name: string;
  };
}

/**
 * Classroom with students grouped by section (from /attendance/students endpoint)
 */
export interface Classroom {
  section: {
    id: string;
    name: string;
    grade: {
      id: string;
      name: string;
      code: string;
      educationLevel: EducationLevel;
      schoolLevel: string;
    };
  };
  students: StudentWithAttendance[];
}

export interface Attendance {
  id: string;
  studentId: string;
  student: Student;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  remarks?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  studentId: string;
  isManual: boolean;
  status: AttendanceStatus;
  remarks?: string;
}

export interface AttendanceResponse {
  data: Attendance[];
  total: number;
  page: number;
  limit: number;
}

export interface AttendanceSummary {
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
  totalStudents?: number;
  markedCount?: number;
  notMarkedCount?: number;
  attendanceRate?: number;
  date?: string;
}

export interface QueryAttendanceParams {
  date?: string;
  gradeId?: string;
  sectionId?: string;
  studentId?: string;
  status?: AttendanceStatus;
  page?: number;
  limit?: number;
}

export interface CreateAttendanceRequest {
  date: string;
  records: AttendanceRecord[];
}

export interface UpdateAttendanceRequest {
  studentId: string;
  status: AttendanceStatus;
  remarks?: string;
}

/**
 * Permission Types
 */
export type PermissionType = 'ONE_TIME' | 'RECURRING';
export type PermissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export interface Permission {
  id: string;
  studentId: string;
  student: Student;
  title: string;
  reason: string;
  permissionType: PermissionType;
  status: PermissionStatus;
  fromDate: string;
  toDate: string;
  fromTime?: string | null;
  toTime?: string | null;
  schedule?: { days: number[] } | null;
  remarks?: string;
  requestedBy: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PermissionsResponse {
  data: Permission[];
  total: number;
  page: number;
  limit: number;
}

export interface QueryPermissionsParams {
  search?: string;
  studentId?: string;
  permissionType?: PermissionType;
  status?: PermissionStatus;
  requestedBy?: string;
  fromDate?: string;
  toDate?: string;
  gradeId?: string;
  sectionId?: string;
  page?: number;
  limit?: number;
}

export interface CreatePermissionRequest {
  studentId: string;
  title: string;
  reason: string;
  permissionType: PermissionType;
  fromDate: string;
  toDate: string;
  fromTime?: string;
  toTime?: string;
  remarks?: string;
  scheduleDays?: number[]; // Days of week for recurring permissions (0=Sun, 1=Mon, etc.)
}

export type FeedbackCategory = 'BUG' | 'SUGGESTION' | 'COMPLAINT' | 'OTHER';

export interface CreateFeedbackRequest {
  category: FeedbackCategory;
  message: string;
}

/**
 * Conduct/Behavior Types
 */
export type ConductType = 'WARNING' | 'SUSPENSION' | 'PRAISE' | 'DETENTION';
export type IncidentStatus = 'OPEN' | 'RESOLVED' | 'UNDER_REVIEW' | 'APPEALED';

export interface ConductRecord {
  id: string;
  studentId: string;
  student: Student;
  type: ConductType;
  date: string;
  description: string;
  severity: number; // 1 = Minor, 2 = Moderate, 3 = Major
  actionTaken?: string;
  pointsDeducted?: number;
  incidentStatus: IncidentStatus;
  resolutionNotes?: string;
  resolvedAt?: string;
  reporterName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConductRecordsResponse {
  data: ConductRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface QueryConductParams {
  search?: string;
  studentId?: string;
  type?: ConductType;
  incidentStatus?: IncidentStatus;
  gradeId?: string;
  sectionId?: string;
  page?: number;
  limit?: number;
}

export interface CreateConductRecordRequest {
  studentId: string;
  type: ConductType;
  date: string;
  description: string;
  severity: number;
  actionTaken?: string;
  pointsDeducted?: number;
}

export interface ResolveConductRecordRequest {
  resolutionNotes: string;
}

export interface PointTransaction {
  id: string;
  points: number;
  type: 'ADD' | 'DEDUCT';
  reason: string;
  createdAt: string;
}

export interface StudentPoints {
  id: string;
  studentId: string;
  currentPoints: number;
  student: Student;
  recentTransactions?: PointTransaction[];
}

export interface StudentPointsResponse {
  data: StudentPoints[];
  total: number;
  page: number;
  limit: number;
}

export interface QueryPointsParams {
  search?: string;
  gradeId?: string;
  sectionId?: string;
  page?: number;
  limit?: number;
}

export interface AddDeductPointsRequest {
  studentId: string;
  points: number;
  reason: string;
}

export interface ConductStats {
  pendingPermissions: number;
  approvedToday: number;
  activeIncidents: number;
  averagePoints: number;
}

export interface StudentCardInfo {
  student: {
    id: string;
    studentId: string;
    firstName: string;
    lastName: string;
    fullName: string;
    photoUrl: string | null;
    grade: {
      id: string;
      name: string;
    };
    section: {
      id: string;
      name: string;
    };
    card: string;
    parents: Parent;
  };

  activePermissions: {
    id: string;
    title: string;
    reason: string;
    permissionType: PermissionType;
    fromDate: string;
    toDate: string;
    fromTime?: string;
    toTime?: string;
    status: PermissionStatus;
  }[];
  hasActivePermission: boolean;
}
