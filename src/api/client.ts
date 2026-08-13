/**
 * API Client
 * Centralized HTTP client with interceptors, error handling, and auth
 */

import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { API_CONFIG } from './config';

/**
 * API Response wrapper
 */
export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  status: number;
  // Pagination metadata (optional)
  total?: number;
  page?: number;
  limit?: number;
}

/**
 * API Error structure
 */
export interface ApiError {
  message: string;
  status: number;
  code?: string;
  errors?: Record<string, string[]>;
}

/**
 * Request configuration
 */
interface RequestConfig extends RequestInit {
  params?: Record<string, string | number | boolean>;
  _retry?: boolean; // Flag to prevent infinite retry loops
}

/**
 * Storage keys
 */
const STORAGE_KEYS = {
  TOKEN: 'userToken',
  REFRESH_TOKEN: 'refreshToken',
  USER: 'currentUser',
  SESSION: 'sessionToken',
};

/**
 * Endpoints where a 401 means the submitted credentials (or refresh token)
 * were rejected — NOT that the caller's access token expired. Running the
 * token-refresh retry here is wrong: the user isn't signed in, so there's no
 * refresh token, and refresh would throw "No refresh token available",
 * masking the real error (e.g. "Invalid credentials"). Let those 401s surface.
 */
const NO_REFRESH_ON_401 = [
  '/auth/login',
  '/auth/change-default-password',
  '/auth/refresh',
];

/**
 * API Client class
 */
class ApiClient {
  private baseURL: string;
  private timeout: number;
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (value: any) => void;
    reject: (reason: any) => void;
  }> = [];
  private unauthorizedListeners: Array<() => void> = [];

  constructor() {
    this.baseURL = API_CONFIG.API_URL;
    this.timeout = API_CONFIG.TIMEOUT;
  }

  /**
   * Subscribe to forced sign-outs (e.g. AuthContext clearing its React
   * state to match storage). Returns an unsubscribe function.
   */
  onUnauthorized(listener: () => void): () => void {
    this.unauthorizedListeners.push(listener);
    return () => {
      this.unauthorizedListeners = this.unauthorizedListeners.filter((l) => l !== listener);
    };
  }

  /**
   * Process queued requests after token refresh
   */
  private processQueue(error: ApiError | null, token: string | null = null) {
    this.failedQueue.forEach((promise) => {
      if (error) {
        promise.reject(error);
      } else {
        promise.resolve(token);
      }
    });

    this.failedQueue = [];
  }

  /**
   * Get auth token from storage
   */
  private async getAuthToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(STORAGE_KEYS.TOKEN);
    } catch (error) {
      console.error('Failed to get auth token:', error);
      return null;
    }
  }

  /**
   * Get refresh token from storage
   */
  private async getRefreshToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
    } catch (error) {
      console.error('Failed to get refresh token:', error);
      return null;
    }
  }

  /**
   * Refresh access token
   */
  private async refreshAccessToken(): Promise<string> {
    const refreshToken = await this.getRefreshToken();

    if (!refreshToken) {
      throw {
        message: 'No refresh token available',
        status: 401,
      } as ApiError;
    }

    try {
      // Make direct fetch call to avoid retry logic
      const response = await fetch(`${this.baseURL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        throw {
          message: 'Failed to refresh token',
          status: response.status,
        } as ApiError;
      }

      const data = await response.json();
      const { accessToken, refreshToken: newRefreshToken, user } = data;

      // Store new tokens
      await SecureStore.setItemAsync(STORAGE_KEYS.TOKEN, accessToken);

      if (newRefreshToken) {
        await SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
      }

      // Update user if provided
      if (user) {
        await SecureStore.setItemAsync(STORAGE_KEYS.USER, JSON.stringify(user));
      }

      return accessToken;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Build URL with query parameters
   */
  private buildUrl(endpoint: string, params?: Record<string, any>): string {
    const url = new URL(endpoint, this.baseURL);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });
    }

    return url.toString();
  }

  /**
   * Create headers with auth token
   */
  private async createHeaders(customHeaders?: HeadersInit): Promise<Headers> {
    const headers = new Headers(customHeaders);

    // Add content type if not set
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    // Add auth token
    const token = await this.getAuthToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  /**
   * Handle unauthorized response by clearing auth and redirecting to sign in
   */
  private async handleUnauthorized(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(STORAGE_KEYS.TOKEN),
      SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN),
      SecureStore.deleteItemAsync(STORAGE_KEYS.USER),
      SecureStore.deleteItemAsync(STORAGE_KEYS.SESSION),
    ]);

    // Let AuthContext (and anything else listening) clear its own React
    // state so it matches storage — otherwise `session` stays stale/truthy
    // until the user manually signs in again.
    this.unauthorizedListeners.forEach((listener) => listener());

    router.replace('/(auth)/login');
  }

  /**
   * Handle API response
   */
  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    const contentType = response.headers.get('content-type');
    const isJson = contentType?.includes('application/json');

    let data;
    if (isJson) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const resolvedMessage = Array.isArray(data.message)
        ? data.message.join(', ')
        : typeof data.message === 'string'
          ? data.message
          : data.message?.message || 'An error occurred';

      const code = data?.code || data?.message?.code;

      // Subscription enforcement: route blocked tenants to the ended screen.
      if (code === 'SUBSCRIPTION_ENDED') {
        try {
          router.replace({
            pathname: '/(app)/subscription-ended' as never,
            params: {
              reason: data?.reason ?? null,
              message: resolvedMessage,
              supportEmail: data?.support?.email ?? null,
              supportPhone: data?.support?.phone ?? null,
            } as never,
          });
        } catch {
          /* navigation is best-effort */
        }
      }

      throw {
        message: resolvedMessage,
        status: response.status,
        code,
        errors: data.errors,
      } as ApiError;
    }
    const hasPaginationMetadata =
      data.data !== undefined &&
      (data.total !== undefined || data.page !== undefined || data.limit !== undefined);

    if (hasPaginationMetadata) {
      // Return paginated response with metadata
      return {
        data: data.data,
        message: data.message,
        status: response.status,
        total: data.total,
        page: data.page,
        limit: data.limit,
      };
    }

    return {
      data: data.data || data,
      message: data.message,
      status: response.status,
    };
  }

  /**
   * Make API request with timeout and token refresh handling
   */
  private async request<T>(endpoint: string, config: RequestConfig = {}): Promise<ApiResponse<T>> {
    const { params, _retry, ...fetchConfig } = config;

    const url = this.buildUrl(endpoint, params);
    const headers = await this.createHeaders(fetchConfig.headers);

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...fetchConfig,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Handle 401 Unauthorized
      const skipRefresh = NO_REFRESH_ON_401.some((p) => endpoint.startsWith(p));
      if (response.status === 401 && !_retry && !skipRefresh) {
        // If already refreshing, queue this request
        if (this.isRefreshing) {
          return new Promise<ApiResponse<T>>((resolve, reject) => {
            this.failedQueue.push({
              resolve: async (token: string) => {
                try {
                  // Retry the request with new token
                  const newHeaders = await this.createHeaders(fetchConfig.headers);
                  const retryResponse = await fetch(url, {
                    ...fetchConfig,
                    headers: newHeaders,
                  });
                  const result = await this.handleResponse<T>(retryResponse);
                  resolve(result);
                } catch (err) {
                  reject(err);
                }
              },
              reject,
            });
          });
        }

        // Start token refresh
        this.isRefreshing = true;

        try {
          const newToken = await this.refreshAccessToken();
          this.processQueue(null, newToken);

          // Retry original request with new token
          const newHeaders = await this.createHeaders(fetchConfig.headers);
          const retryResponse = await fetch(url, {
            ...fetchConfig,
            headers: newHeaders,
          });

          this.isRefreshing = false;
          return this.handleResponse<T>(retryResponse);
        } catch (refreshError) {
          this.processQueue(refreshError as ApiError, null);
          this.isRefreshing = false;

          // Only force a full sign-out when the refresh token itself was
          // rejected by the server (401/403). A network error, timeout, or
          // a transient 5xx from the API should not wipe an otherwise-valid
          // session — the user would be logged out over a momentary blip.
          const status = (refreshError as ApiError)?.status;
          if (status === 401 || status === 403) {
            await this.handleUnauthorized();
          }

          throw refreshError;
        }
      }

      return this.handleResponse<T>(response);
    } catch (error: any) {
      clearTimeout(timeoutId);

      // Handle timeout
      if (error.name === 'AbortError') {
        throw {
          message: 'Request timeout',
          status: 408,
        } as ApiError;
      }

      // Handle network errors
      if (error.message === 'Network request failed') {
        throw {
          message: 'Network error. Please check your connection.',
          status: 0,
        } as ApiError;
      }

      // Re-throw API errors
      throw error;
    }
  }

  /**
   * GET request
   */
  async get<T>(endpoint: string, params?: Record<string, any>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'GET',
      params,
    });
  }

  /**
   * POST request
   */
  async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * PUT request
   */
  async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * PATCH request
   */
  async patch<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
    });
  }

  /**
   * Upload file (multipart/form-data)
   */
  async upload<T>(
    endpoint: string,
    formData: FormData,
    method: 'POST' | 'PATCH' = 'POST'
  ): Promise<ApiResponse<T>> {
    const headers = await this.createHeaders();
    // Remove Content-Type to let browser set it with boundary
    headers.delete('Content-Type');

    return this.request<T>(endpoint, {
      method,
      headers,
      body: formData,
    });
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

/**
 * Helper function to check if error is an API error
 */
export const isApiError = (error: any): error is ApiError => {
  return error && typeof error.message === 'string' && typeof error.status === 'number';
};
