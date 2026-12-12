/**
 * API Configuration Settings
 */

const normalizeUrl = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  return value.trim().replace(/\/$/, '');
};

const getEnvironment = () => {
  return __DEV__ ? 'development' : 'production';
};

const envName = getEnvironment();

const explicitApiUrl = normalizeUrl(process.env.EXPO_PUBLIC_API_URL);
const explicitDevApiUrl = normalizeUrl(process.env.EXPO_PUBLIC_API_URL_DEV);
const explicitProdApiUrl = normalizeUrl(process.env.EXPO_PUBLIC_API_URL_PROD);
const explicitWebUrl = normalizeUrl(process.env.EXPO_PUBLIC_WEB_URL);
const explicitDevWebUrl = normalizeUrl(process.env.EXPO_PUBLIC_WEB_URL_DEV);
const explicitProdWebUrl = normalizeUrl(process.env.EXPO_PUBLIC_WEB_URL_PROD);

const FALLBACK = {
  development: {
    API_URL: 'http://192.168.1.66:6674',
    WEB_URL: 'http://192.168.1.66:3000',
    TIMEOUT: 30000,
  },
  production: {
    API_URL: 'https://fantastic-amphibian-limitify-1df037f5.koyeb.app',
    WEB_URL: 'https://atlasapp.com',
    TIMEOUT: 10000,
  },
};

// Dev only: the machine serving the JS bundle (Metro) is the machine running the
// API, so follow its address instead of a hard-coded LAN IP that changes whenever
// the Mac joins another network. Works for the simulator (localhost) and phones.
const metroHost = (): string | undefined => {
  if (!__DEV__) return undefined;
  try {
    const scriptURL: string | undefined = require('react-native').NativeModules?.SourceCode?.scriptURL;
    return scriptURL?.match(/^https?:\/\/([^:/]+)/)?.[1];
  } catch {
    return undefined;
  }
};
const followMetro = (url: string | undefined) => {
  const host = metroHost();
  if (!url || !host) return url;
  // Only rewrite private-network / loopback hosts, never a real domain.
  return url.replace(/^(https?:\/\/)(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|localhost)(?=[:/]|$)/, `$1${host}`);
};

const resolveApiUrl = () => {
  if (explicitApiUrl) return followMetro(explicitApiUrl)!;
  if (envName === 'development') return explicitDevApiUrl || FALLBACK.development.API_URL;
  return explicitProdApiUrl || FALLBACK.production.API_URL;
};

const resolveWebUrl = () => {
  if (explicitWebUrl) return followMetro(explicitWebUrl)!;
  if (envName === 'development') return explicitDevWebUrl || FALLBACK.development.WEB_URL;
  return explicitProdWebUrl || FALLBACK.production.WEB_URL;
};

export const API_CONFIG = {
  API_URL: resolveApiUrl(),
  WEB_URL: resolveWebUrl(),
  TIMEOUT: FALLBACK[envName].TIMEOUT,
};

export const API_ENDPOINTS = {
  auth: {
    signIn: '/auth/login',
    changeDefaultPassword: '/auth/change-default-password',
    me: '/auth/profile',
    signOut: '/auth/logout',
    refreshToken: '/auth/refresh',
  },
  students: {
    base: '/students',
    scanCard: '/students/scan-card',
  },
  parents: {
    myChildren: '/parents/my-children',
    myFinancials: '/parents/my-financials',
    myClassroom: '/parents/my-classroom',
    myAttendance: '/parents/my-attendance',
    performance: '/parents/performance',
  },
  permissions: {
    base: '/permissions',
  },
  attendance: {
    base: '/attendance/students',
    records: '/attendance/records',
    create: '/attendance/mark',
    markBulk: '/attendance/mark-bulk',
    summary: '/attendance/stats',
  },
  // Campus check-in / check-out (distinct from in-class attendance)
  schoolEntry: {
    roster: '/school-entry/roster',
    mark: '/school-entry/mark',
    markBulk: '/school-entry/mark-bulk',
    student: '/school-entry/student',
    overview: '/school-entry/analytics/overview',
  },
  // In-class attendance (teacher marks their subject in a section)
  classAttendance: {
    myClasses: '/attendance/my-classes',
    roster: '/attendance/class',
    mark: '/attendance/class/mark',
  },
  conduct: {
    records: '/conduct/records',
    points: '/conduct/points',
    stats: '/conduct/stats/overview',
  },
  chat: {
    conversations: '/chat/conversations',
    contacts: '/chat/contacts',
    unreadCount: '/chat/unread-count',
    groups: '/chat/groups',
    sectionGroup: '/chat/groups/section',
    channels: '/chat/channels',
    schoolChannel: '/chat/channels/school',
  },
  announcements: {
    base: '/announcements',
    my: '/announcements/my',
    stats: '/announcements/stats',
  },
  feedback: {
    base: '/feedback',
  },
  notifications: {
    base: '/notifications',
    my: '/notifications/my',
    stats: '/notifications/stats',
    unreadCount: '/notifications/unread-count',
    readAll: '/notifications/read-all',
    clearAll: '/notifications/clear-all',
  },
  push: {
    register: '/push/register',
    unregister: '/push/unregister',
  },
};
