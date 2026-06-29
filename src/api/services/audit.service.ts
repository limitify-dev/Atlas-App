import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

/* ─── Types ─────────────────────────────────────────────────── */

export type AuditModule =
  | 'Dashboard'
  | 'Students'
  | 'Teachers'
  | 'Staff'
  | 'Finance'
  | 'Library'
  | 'Attendance'
  | 'Reports'
  | 'Academics'
  | 'Communications'
  | 'Settings'
  | 'Auth';

export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'VIEW'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | 'IMPORT'
  | 'PUBLISH'
  | 'ARCHIVE'
  | 'APPROVE'
  | 'REJECT'
  | 'ASSIGN'
  | 'REVOKE';

export interface AuditActor {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
}

export interface AuditTarget {
  /** Type of resource that was acted upon, e.g. "Student", "Invoice", "Announcement" */
  resourceType: string;
  /** ID of the resource */
  resourceId: string;
  /** Human-readable label, e.g. student name or invoice number */
  resourceLabel?: string | null;
}

export interface AuditLogEntry {
  id: string;
  /** ISO timestamp */
  timestamp: string;
  action: AuditAction;
  module: AuditModule;
  severity: AuditSeverity;
  /** Human-readable description of what happened */
  description: string;
  actor: AuditActor;
  target?: AuditTarget | null;
  /** IP address of the requester */
  ipAddress?: string | null;
  /** User-agent / device string */
  userAgent?: string | null;
  /** Arbitrary key-value metadata (e.g. changed fields before/after) */
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuditLogResponse {
  data: AuditLogEntry[];
  meta: AuditLogMeta;
}

export interface AuditStatsResponse {
  totalToday: number;
  totalThisWeek: number;
  totalThisMonth: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  byModule: Record<AuditModule, number>;
  byAction: Record<AuditAction, number>;
}

/* ─── Query params ───────────────────────────────────────────── */

export interface AuditLogParams {
  page?: number;
  limit?: number;
  /** Filter by one or more modules (comma-separated) */
  module?: AuditModule | string;
  /** Filter by action type */
  action?: AuditAction | string;
  /** Filter by severity */
  severity?: AuditSeverity | string;
  /** Filter entries by a specific actor's user ID */
  actorId?: string;
  /** Filter entries targeting a specific resource type */
  resourceType?: string;
  /** Filter entries targeting a specific resource ID */
  resourceId?: string;
  /** ISO date string — return entries at or after this timestamp */
  from?: string;
  /** ISO date string — return entries at or before this timestamp */
  to?: string;
  /** Free-text search across description, actor name and resource label */
  search?: string;
  /** Sort order — defaults to newest first */
  sort?: 'asc' | 'desc';
}

/* ─── Service ────────────────────────────────────────────────── */

export const auditService = {
  /**
   * Fetch a paginated list of audit log entries.
   * Requires admin or compliance role.
   */
  async getLogs(params?: AuditLogParams) {
    return apiClient.get<AuditLogResponse>(API_ENDPOINTS.audit.logs, params);
  },

  /**
   * Fetch a single audit log entry by ID.
   */
  async getLog(id: string) {
    return apiClient.get<AuditLogEntry>(`${API_ENDPOINTS.audit.logs}/${id}`);
  },

  /**
   * Fetch aggregate statistics for the audit log dashboard.
   */
  async getStats() {
    return apiClient.get<AuditStatsResponse>(API_ENDPOINTS.audit.stats);
  },

  /**
   * Fetch logs scoped to a specific actor (user).
   */
  async getLogsByActor(actorId: string, params?: Omit<AuditLogParams, 'actorId'>) {
    return apiClient.get<AuditLogResponse>(
      `${API_ENDPOINTS.audit.logs}/actor/${actorId}`,
      params,
    );
  },

  /**
   * Fetch logs scoped to a specific resource.
   */
  async getLogsByResource(
    resourceType: string,
    resourceId: string,
    params?: Omit<AuditLogParams, 'resourceType' | 'resourceId'>,
  ) {
    return apiClient.get<AuditLogResponse>(
      `${API_ENDPOINTS.audit.logs}/resource/${resourceType}/${resourceId}`,
      params,
    );
  },

  /**
   * Export audit logs as a downloadable CSV/JSON blob URL.
   * The backend returns a signed download URL.
   */
  async exportLogs(params?: AuditLogParams & { format?: 'csv' | 'json' }) {
    return apiClient.get<{ downloadUrl: string; expiresAt: string }>(
      API_ENDPOINTS.audit.export,
      params,
    );
  },
};
