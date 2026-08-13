import { apiClient } from '../client';

export interface DashboardStats {
  totalStudents: number;
  activeClasses: number;
  totalTeachers: number;
  totalUsers: number;
  attendanceRate: string;
  attendanceChange: string;
  todayPresent: number;
  todayTotal: number;
  pendingPermissions: number;
  activePermissions: number;
  todayApprovedPermissions: number;
  activeIncidents: number;
  openInvoices: number;
  pendingPaymentSubmissions: number;
  partiallyPaidInvoices: number;
  weeklyChartData: { day: string; date: string; present: number; total: number; rate: number }[];
}

export const dashboardService = {
  async getStats() {
    return apiClient.get<DashboardStats>('/dashboard/stats');
  },
};
