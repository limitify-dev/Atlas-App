import { Student } from '@/types/api';
import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export interface ParentFinancialInvoice {
  id: string;
  type: 'LIBRARY_MISSING_BOOK' | 'SCHOOL_FEES';
  amount: number;
  currency: string;
  status: 'UNPAID' | 'PAID' | 'PENDING_VERIFICATION' | 'OVERDUE' | 'PARTIALLY_PAID';
  issuedAt: string;
  description: string;
  feeDescription?: string;
  term?: string | null;
  category?: string | null;
  dueDate?: string | null;
  gracePeriodApproved?: string | null;
  amountPaid?: number;
  amountOutstanding?: number;
  paidAt?: string | null;
  book: {
    id: string;
    title: string;
    author: string;
    price: number;
  } | null;
  bookCopy: {
    id: string;
    code: string;
    status: string;
  } | null;
  student: {
    id: string;
    studentId: string;
    fullName: string;
    section: string | null;
    grade: string | null;
  } | null;
  transaction: {
    id: string;
    issueDate: string;
    dueDate: string;
    returnDate: string | null;
    remarks: string | null;
  };
  activePromise?: {
    id: string;
    status: 'ACTIVE' | 'APPROVED';
    promisedDate: string;
    note: string | null;
  } | null;
}

export interface ParentFinancialsResponse {
  invoices: ParentFinancialInvoice[];
  summary: {
    outstanding: number;
    count: number;
    currency: string;
  };
}

export interface ClassroomTeacher {
  id: string;
  name: string;
  specialization: string | null;
  photoUrl: string | null;
  email: string | null;
  phone: string | null;
}

export interface ClassroomCourse {
  subjectId: string;
  name: string;
  code: string;
  teachers: ClassroomTeacher[];
}

export interface ChildClassroom {
  studentId: string;
  studentName: string;
  studentCode: string;
  grade: { id: string; name: string } | null;
  section: { id: string; name: string } | null;
  classTeacher: ClassroomTeacher | null;
  courses: ClassroomCourse[];
}

export interface ChildPerformanceSubject {
  subjectId: string;
  name: string;
  percentage: number;
  term: string;
  comment: string | null;
}

export interface ChildPerformance {
  studentId: string;
  studentName: string;
  grade: { id: string; name: string } | null;
  section: { id: string; name: string } | null;
  overallAverage: number | null;
  gradedSubjects: number;
  subjects: ChildPerformanceSubject[];
  assignments: { graded: number; averageScore: number | null };
}

export const parentService = {
  async getMyChildren(): Promise<Student[]> {
    const response = await apiClient.get<Student[]>(API_ENDPOINTS.parents.myChildren);
    return response.data;
  },

  async getMyFinancials(filters?: { status?: string }): Promise<ParentFinancialsResponse> {
    const response = await apiClient.get<ParentFinancialsResponse>(
      API_ENDPOINTS.parents.myFinancials,
      filters?.status ? { status: filters.status } : undefined,
    );
    return response.data;
  },

  async submitPaymentProof(invoiceId: string, proofUrl: string, note?: string, amountClaimed?: number) {
    const response = await apiClient.post(`/finance/invoices/${invoiceId}/submit-proof`, {
      proofUrl,
      note,
      amountClaimed,
    });
    return response.data;
  },

  async promiseToPay(invoiceId: string, promisedDate: string, note?: string) {
    const response = await apiClient.post(`/finance/invoices/${invoiceId}/promise`, {
      promisedDate,
      note,
    });
    return response.data;
  },

  /**
   * Each child's classroom: grade, section, class teacher (homeroom), and the
   * courses they take with each subject's teacher and contact details.
   */
  async getMyClassroom(studentId?: string): Promise<ChildClassroom[]> {
    const response = await apiClient.get<ChildClassroom[]>(
      API_ENDPOINTS.parents.myClassroom,
      studentId ? { studentId } : undefined,
    );
    return response.data;
  },

  /**
   * Child's academic performance summary — graded subject percentages,
   * overall average, and assignment stats.
   */
  async getMyPerformance(filters?: {
    studentId?: string;
    term?: string;
  }): Promise<ChildPerformance[]> {
    const response = await apiClient.get<ChildPerformance[]>(
      API_ENDPOINTS.parents.performance,
      filters && (filters.studentId || filters.term) ? filters : undefined,
    );
    return response.data;
  },
};
