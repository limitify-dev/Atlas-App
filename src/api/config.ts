/**
 * API Configuration Settings
 */

const ENV = {
  development: {
    API_URL: 'http://192.168.1.68:4000',
    TIMEOUT: 30000,
  },
  production: {
    API_URL: 'https://api.atlasapp.com',
    TIMEOUT: 10000,
  },
};

const getEnvironment = () => {
  return __DEV__ ? 'development' : 'production';
};

export const API_CONFIG = ENV[getEnvironment()];

export const API_ENDPOINTS = {
  auth: {
    signIn: '/auth/login',
    me: '/auth/profile',
    signOut: '/auth/logout',
    refreshToken: '/auth/refresh',
  },
};
