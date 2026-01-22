/**
 * Authentication Service
 * Handles all authentication-related API calls
 */

import * as AsyncStorage from 'expo-secure-store';
import { apiClient } from '@/api/client';
import { API_ENDPOINTS } from '@/api/config';
import type { SignInRequest, SignInResponse, User } from '@/types/api';

/**
 * Storage keys
 */
const STORAGE_KEYS = {
  TOKEN: 'userToken',
  REFRESH_TOKEN: 'refreshToken',
  USER: 'currentUser',
};

/**
 * Authentication Service
 */
export class AuthService {
  /**
   * Sign in user
   */
  static async signIn(identifier: string, password: string): Promise<User> {
    const response = await apiClient.post<SignInResponse>(API_ENDPOINTS.auth.signIn, {
      identifier,
      password,
    } as SignInRequest);

    // Store tokens and user data
    await Promise.all([
      AsyncStorage.setItemAsync(STORAGE_KEYS.TOKEN, response.data.accessToken),
      AsyncStorage.setItemAsync(STORAGE_KEYS.USER, JSON.stringify(response.data.user)),
      response.data.refreshToken
        ? AsyncStorage.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, response.data.refreshToken)
        : Promise.resolve(),
    ]);

    return response.data.user;
  }

  /**
   * Sign out user
   */
  static async signOut(): Promise<void> {
    try {
      // Call backend to invalidate token
      await apiClient.post(API_ENDPOINTS.auth.signOut);
    } catch (error) {
      console.error('Sign out API call failed:', error);
      // Continue with local cleanup even if API fails
    }

    // Clear local storage
    await Promise.all([
      AsyncStorage.deleteItemAsync(STORAGE_KEYS.TOKEN),
      AsyncStorage.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN),
      AsyncStorage.deleteItemAsync(STORAGE_KEYS.USER),
    ]);
  }

  /**
   * Get stored token
   */
  static async getToken(): Promise<string | null> {
    return await AsyncStorage.getItemAsync(STORAGE_KEYS.TOKEN);
  }

  /**
   * Check if user is authenticated
   */
  static async isAuthenticated(): Promise<boolean> {
    const token = await AsyncStorage.getItemAsync(STORAGE_KEYS.TOKEN);
    return !!token;
  }

  /**
   * Get current user from storage
   */
  static async getCurrentUser(): Promise<User | null> {
    const userJson = await AsyncStorage.getItemAsync(STORAGE_KEYS.USER);
    if (!userJson) return null;

    try {
      return JSON.parse(userJson) as User;
    } catch (error) {
      console.error('Failed to parse user data:', error);
      return null;
    }
  }

  /**
   * Refresh user data from server
   */
  static async refreshUser(): Promise<User> {
    const token = this.refreshAccessToken();
    if (!token) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post<User>(API_ENDPOINTS.auth.me, {
      token,
    });
    await AsyncStorage.setItemAsync(STORAGE_KEYS.USER, JSON.stringify(response.data));
    return response.data;
  }

  /**
   * Refresh access token using refresh token
   */
  static async refreshAccessToken(): Promise<string> {
    const refreshToken = await AsyncStorage.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post<{ accessToken: string }>(
      API_ENDPOINTS.auth.refreshToken,
      {
        refreshToken,
      }
    );

    await AsyncStorage.setItemAsync(STORAGE_KEYS.TOKEN, response.data.accessToken);
    return response.data.accessToken;
  }
}
