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
  status: string;
  emailVerified: boolean;
  createdAt: Date;
}
