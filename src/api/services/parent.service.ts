import { Student } from '@/types/api';
import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export interface ParentFinancialInvoice {
  id: string;
  type: 'LIBRARY_MISSING_BOOK';
  amount: number;
  currency: string;
  status: 'UNPAID' | 'PAID';
  issuedAt: string;
  description: string;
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
}

export interface ParentFinancialsResponse {
  invoices: ParentFinancialInvoice[];
  summary: {
    outstanding: number;
    count: number;
  };
}

export const parentService = {
  async getMyChildren(): Promise<Student[]> {
    const response = await apiClient.get<Student[]>(API_ENDPOINTS.parents.myChildren);
    return response.data;
  },

  async getMyFinancials(): Promise<ParentFinancialsResponse> {
    const response = await apiClient.get<ParentFinancialsResponse>(API_ENDPOINTS.parents.myFinancials);
    return response.data;
  },
};
