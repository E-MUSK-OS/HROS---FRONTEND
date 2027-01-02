export function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || '';
  if (typeof window !== 'undefined') {
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isLocalHost && (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
      return `${window.location.protocol}//${window.location.hostname}:5002/api/v1`;
    }
  }
  return envUrl || 'http://localhost:5002/api/v1';
}

const API_BASE_URL = getApiBaseUrl();

const AUTH_TOKEN_STORAGE_KEY = 'hros_auth_token';

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      window.dispatchEvent(new CustomEvent('hros_auth_token_updated', { detail: { token } }));
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

// Background non-blocking warm-up probe to eliminate Render cold start delays
if (typeof window !== 'undefined') {
  try {
    const lastWarmup = sessionStorage.getItem('hros_backend_warmup');
    const now = Date.now();
    if (!lastWarmup || now - parseInt(lastWarmup, 10) > 10 * 60 * 1000) {
      sessionStorage.setItem('hros_backend_warmup', now.toString());
      const rootUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
      if (rootUrl && !rootUrl.includes('localhost')) {
        fetch(`${rootUrl}/health`, { method: 'GET', mode: 'cors' }).catch(() => {});
      }
    }
  } catch {
    // Ignore warmup probe exceptions
  }
}

async function fetchBlobWithAuth(
  endpoint: string,
  options: RequestInit,
  fallbackError: string
): Promise<Blob> {
  const buildHeaders = () => {
    const headers = new Headers(options.headers || {});
    const token = getStoredAuthToken();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  };

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: buildHeaders(),
    credentials: 'include',
  });

  if (response.status === 401) {
    const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => null);
    if (refreshRes?.ok) {
      const refreshJson = await refreshRes.json().catch(() => null);
      if (refreshJson?.data?.token) {
        setStoredAuthToken(refreshJson.data.token);
      }
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: buildHeaders(),
        credentials: 'include',
      });
    }
  }

  if (!response.ok) {
    const json = await response.json().catch(() => null);
    throw new Error(json?.error?.message || fallbackError);
  }
  return response.blob();
}

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  error?: {
    message: string;
    details?: any[];
  };
}

class ApiError extends Error {
  status?: number;
  details?: any[];
  constructor(message: string, details?: any[], status?: number) {
    super(message);
    this.name = 'ApiError';
    this.details = details;
    this.status = status;
  }
}

const getCache = new Map<string, { data: any; fetchedAt: number }>();
const getInFlight = new Map<string, Promise<any>>();
const GET_CACHE_TTL_MS = 15000;

function shouldCacheGet(endpoint: string): boolean {
  if (endpoint.includes('/messages')) return false;
  if (endpoint.startsWith('/auth/')) return false;
  if (endpoint.startsWith('/notifications/badges')) return false;
  return true;
}

async function fetcher<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();

  // Invalidate cached GET data on any mutation
  if (method !== 'GET') {
    getCache.clear();
    badgesCache = null;
    badgesInFlight = null;
  }

  const tokenScope = (getStoredAuthToken() || 'anon').slice(-16);
  const cacheKey = `${tokenScope}:${endpoint}`;
  if (method === 'GET' && shouldCacheGet(endpoint)) {
    const cached = getCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < GET_CACHE_TTL_MS) {
      return cached.data as T;
    }
    const existingFlight = getInFlight.get(cacheKey);
    if (existingFlight) {
      return existingFlight as Promise<T>;
    }
  }

  const token = getStoredAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  // If sending FormData (file upload), remove Content-Type so browser sets boundary
  if (options.body instanceof FormData) {
    delete (headers as Record<string, string>)['Content-Type'];
  }

  const runFetch = async (): Promise<T> => {
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        credentials: 'include', // sends cookies
      });
    } catch (networkErr) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hros_health_check_now'));
      }
      throw networkErr;
    }

    if (response.status === 502 || response.status === 503 || response.status === 504) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hros_health_check_now'));
      }
    }

    const json: ApiResponse<T> = await response.json().catch(() => ({
      success: false,
      data: null as any,
      error: { message: `Request failed with status ${response.status}` },
    }));

    if (!response.ok || !json.success) {
      const errorMsg = json.error?.message || `Error ${response.status}: Request failed`;
      throw new ApiError(errorMsg, json.error?.details, response.status);
    }

    if (method === 'GET' && shouldCacheGet(endpoint)) {
      getCache.set(cacheKey, { data: json.data, fetchedAt: Date.now() });
    }

    return json.data;
  };

  if (method === 'GET' && shouldCacheGet(endpoint)) {
    const promise = runFetch().finally(() => {
      getInFlight.delete(cacheKey);
    });
    getInFlight.set(cacheKey, promise);
    return promise;
  }

  return runFetch();
}

function buildQueryString(params?: Record<string, any>): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'undefined') {
      searchParams.append(key, String(value));
    }
  }
  const q = searchParams.toString();
  return q ? `?${q}` : '';
}

let badgesInFlight: Promise<{
  unreadNotifications: number;
  unreadAnnouncements: number;
  unreadChats: number;
  unreadTasks?: number;
  unreadTaskBoard?: number;
  unreadReports?: number;
  unreadLeaves?: number;
  unreadCalendar?: number;
  unreadTeam?: number;
  pendingApprovals: number;
}> | null = null;
let badgesCache: {
  data: {
    unreadNotifications: number;
    unreadAnnouncements: number;
    unreadChats: number;
    unreadTasks?: number;
    unreadTaskBoard?: number;
    unreadReports?: number;
    unreadLeaves?: number;
    unreadCalendar?: number;
    unreadTeam?: number;
    pendingApprovals: number;
  };
  fetchedAt: number;
} | null = null;

export const api = {
  // Auth
  auth: {
    checkSetup: () => fetcher<{ adminExists: boolean; workspaceName: string }>('/auth/setup-status'),
    setupAdmin: async (data: any) => {
      const res = await fetcher<{ user: any; token: string }>('/auth/setup-admin', { method: 'POST', body: JSON.stringify(data) });
      if (res?.token) setStoredAuthToken(res.token);
      return res;
    },
    login: async (credentials: { email: string; password: string; otp?: string }) => {
      const res = await fetcher<{ user?: any; token?: string; requiresOtp?: boolean; email?: string; message?: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      if (res?.token) setStoredAuthToken(res.token);
      return res;
    },
    logout: async () => {
      try {
        return await fetcher<{ message: string }>('/auth/logout', { method: 'POST' });
      } finally {
        setStoredAuthToken(null);
      }
    },
    me: async () => {
      const res = await fetcher<{ user: any; workspace: any; token?: string }>('/auth/me');
      if (res?.token) setStoredAuthToken(res.token);
      return res;
    },
    register: async (data: {
      fullName: string;
      email: string;
      password: string;
      role: 'ADMIN' | 'USER' | 'MASTER_ADMIN';
      phone?: string;
      department?: string;
      jobTitle?: string;
    }) => {
      const res = await fetcher<{
        requiresApproval: boolean;
        message: string;
        user: any;
        token?: string;
      }>('/auth/register', { method: 'POST', body: JSON.stringify(data) });
      if (res?.token) setStoredAuthToken(res.token);
      return res;
    },
    changePassword: (data: any) => fetcher<{ message: string }>('/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
    forgotPassword: (email: string) =>
      fetcher<{ message: string; email?: string; expiresInSeconds?: number }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    verifyOtp: (data: { email: string; otp: string }) =>
      fetcher<{ valid: boolean; message: string }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    resetPassword: (data: { email?: string; otp?: string; token?: string; newPassword: string }) =>
      fetcher<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // Invitations
  invitations: {
    getNextCode: () => fetcher<{ userCode: string; prefix?: string }>('/invitations/next-code'),
    list: (params?: { page?: number; limit?: number; status?: string; search?: string }) =>
      fetcher<{ invitations: any[]; pagination: any }>(`/invitations${buildQueryString(params)}`),
    create: (data: { email: string; department?: string; jobTitle?: string; userCode?: string; deviceEmployeeId?: string | null; isSupervisor?: boolean }) =>
      fetcher<{ invitation: any; emailDelivery: any }>('/invitations', { method: 'POST', body: JSON.stringify(data) }),
    resend: (id: string) => fetcher<{ message: string; invitation: any }>(`/invitations/${id}/resend`, { method: 'POST' }),
    cancel: (id: string) => fetcher<{ message: string; invitation: any }>(`/invitations/${id}/cancel`, { method: 'POST' }),
    delete: (id: string) => fetcher<{ message: string }>(`/invitations/${id}`, { method: 'DELETE' }),
    validateToken: (token: string) =>
      fetcher<{ email: string; department?: string; jobTitle?: string; userCode?: string; inviterName: string; workspaceName: string }>(
        '/invitations/validate',
        { method: 'POST', body: JSON.stringify({ token }) }
      ),
    accept: (data: any) => fetcher<{ user: any; token: string }>('/invitations/accept', { method: 'POST', body: JSON.stringify(data) }),
    downloadSampleExcel: async (): Promise<Blob> =>
      fetchBlobWithAuth('/invitations/sample-excel', { method: 'GET' }, 'Failed to download sample Excel'),
    bulkUpload: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return fetcher<{ createdCount: number; invitations: any[] }>('/invitations/bulk-upload', {
        method: 'POST',
        body: formData,
      });
    },
  },

  // Users
  users: {
    list: (params?: { page?: number; limit?: number; search?: string; status?: string; department?: string }) =>
      fetcher<{ members: any[]; pagination: any }>(`/users${buildQueryString(params)}`),
    get: (id: string) => fetcher<{ user: any }>(`/users/${id}`),
    selectList: () => fetcher<{ users: any[] }>('/users/select'),
    updateProfile: (data: any) => fetcher<{ user: any }>('/users/profile', { method: 'PUT', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: {
        role?: 'ADMIN' | 'USER';
        department?: string | null;
        jobTitle?: string | null;
        isSupervisor?: boolean;
        basicSalary?: number;
        dailyHours?: number;
        deviceEmployeeId?: string | null;
      }
    ) =>
      fetcher<{ user: any; message: string }>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    updateStatus: (id: string, status: string) =>
      fetcher<{ user: any }>(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    delete: (id: string) => fetcher<{ message: string }>(`/users/${id}`, { method: 'DELETE' }),
    exportExcel: async (userIds: string[]): Promise<Blob> =>
      fetchBlobWithAuth(
        '/users/export-excel',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds }),
        },
        'Failed to download team members Excel'
      ),
    bulkImport: (file: File, userIds?: string[]) => {
      const formData = new FormData();
      formData.append('file', file);
      if (userIds && userIds.length > 0) {
        formData.append('userIds', JSON.stringify(userIds));
      }
      return fetcher<{ updatedCount: number }>('/users/bulk-import', {
        method: 'POST',
        body: formData,
      });
    },
    getPermissions: (id: string) =>
      fetcher<{
        member: any;
        catalog: Array<{ key: string; label: string; description: string; category: string }>;
      }>(`/users/${id}/permissions`),
    updatePermissions: (id: string, permissions: string[]) =>
      fetcher<{ permissions: string[]; newlyGranted: string[]; revoked: string[] }>(
        `/users/${id}/permissions`,
        { method: 'PUT', body: JSON.stringify({ permissions }) }
      ),
  },

  // Departments (Sub Admin Management)
  departments: {
    list: () => fetcher<{ departments: any[]; total: number }>('/departments'),
    create: (data: { name: string; status?: 'ACTIVE' | 'INACTIVE' }) =>
      fetcher<{ department: any; message: string }>('/departments', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateStatus: (id: string, status?: 'ACTIVE' | 'INACTIVE') =>
      fetcher<{ department: any; message: string }>(`/departments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    delete: (id: string) =>
      fetcher<{ message: string }>(`/departments/${id}`, {
        method: 'DELETE',
      }),
  },

  // Projects
  projects: {
    list: (params?: { status?: string; search?: string }) =>
      fetcher<{ projects: any[] }>(`/projects${buildQueryString(params)}`),
    get: (id: string) => fetcher<{ project: any }>(`/projects/${id}`),
    create: (data: any) => fetcher<{ project: any }>('/projects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => fetcher<{ project: any }>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    updateMembers: (id: string, userIds: string[]) =>
      fetcher<{ message: string }>(`/projects/${id}/members`, { method: 'PUT', body: JSON.stringify({ userIds }) }),
    delete: (id: string) => fetcher<{ message: string }>(`/projects/${id}`, { method: 'DELETE' }),
  },

  // Tasks
  tasks: {
    list: (params?: { status?: string; priority?: string; projectId?: string; assigneeId?: string; search?: string }) =>
      fetcher<{ tasks: any[] }>(`/tasks${buildQueryString(params)}`),
    get: (id: string) => fetcher<{ task: any }>(`/tasks/${id}`),
    create: (data: any) => fetcher<{ task: any }>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => fetcher<{ task: any }>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => fetcher<{ message: string }>(`/tasks/${id}`, { method: 'DELETE' }),
    toggleChecklist: (itemId: string, isCompleted: boolean) =>
      fetcher<{ item: any }>(`/tasks/checklists/${itemId}`, { method: 'PATCH', body: JSON.stringify({ isCompleted }) }),
    toggleAllChecklists: (taskId: string, isCompleted: boolean) =>
      fetcher<{ checklists: any[] }>(`/tasks/${taskId}/checklists/toggle-all`, { method: 'PATCH', body: JSON.stringify({ isCompleted }) }),
    addComment: (id: string, content: string) =>
      fetcher<{ comment: any }>(`/tasks/${id}/comments`, { method: 'POST', body: JSON.stringify({ content }) }),
    start: (id: string) => fetcher<{ task: any }>(`/tasks/${id}/start`, { method: 'POST' }),
    undoStart: (id: string) => fetcher<{ task: any }>(`/tasks/${id}/undo-start`, { method: 'POST' }),
    forward: (id: string, data: { toUserId: string; reason?: string }) =>
      fetcher<{ task: any }>(`/tasks/${id}/forward`, { method: 'POST', body: JSON.stringify(data) }),
    reassign: (id: string) => fetcher<{ task: any }>(`/tasks/${id}/reassign`, { method: 'POST' }),
  },

  // Reports
  reports: {
    list: (params?: { status?: string; taskId?: string }) =>
      fetcher<{ reports: any[] }>(`/reports${buildQueryString(params)}`),
    userSummaries: (params?: { search?: string; department?: string }) =>
      fetcher<{ users: any[]; departments: string[] }>(`/reports/user-summaries${buildQueryString(params)}`),
    userDetail: (userId: string, date?: string) =>
      fetcher<{
        user: any;
        metrics: any;
        availableDates?: string[];
        statusDistribution: Record<string, number>;
        priorityDistribution: Record<string, number>;
        monthlyTrend: Array<{ key: string; label: string; assigned: number; completed: number; overdue: number }>;
        tasks: any[];
        reports: any[];
      }>(`/reports/user-summaries/${userId}${date ? `?date=${encodeURIComponent(date)}` : ''}`),
    get: (id: string) => fetcher<{ report: any }>(`/reports/${id}`),
    submit: (data: any) => fetcher<{ report: any }>('/reports', { method: 'POST', body: JSON.stringify(data) }),
    review: (id: string, data: { status: string; feedback?: string }) =>
      fetcher<{ report: any }>(`/reports/${id}/review`, { method: 'POST', body: JSON.stringify(data) }),
  },

  // Salary & Payroll
  salaries: {
    list: (params?: { month?: number; year?: number; search?: string; department?: string }) =>
      fetcher<{ month: number; year: number; items: any[]; departments: string[]; history: any[] }>(
        `/salaries${buildQueryString(params)}`
      ),
    upsert: (
      userId: string,
      data: {
        month: number;
        year: number;
        basicSalary: number;
        dailyHours: number;
        monthlyHours?: number;
        workedHours?: number | null;
        overtimeHours: number;
        fullLeaveDays: number;
        halfDays: number;
        lessHours: number;
        otherDeduction: number;
        bonus: number;
        status: 'PENDING' | 'PAID';
        remarks?: string | null;
      }
    ) =>
      fetcher<{ salary: any }>(`/salaries/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    importSheet: (data: {
      month: number;
      year: number;
      rows: Array<{
        identifier: string;
        workedHours?: number;
        overtimeHours?: number;
        fullLeaveDays?: number;
        halfDays?: number;
        lessHours?: number;
        otherDeduction?: number;
        bonus?: number;
        remarks?: string | null;
      }>;
    }) =>
      fetcher<{ matchedCount: number; matchedUsers: string[]; unmatchedIdentifiers: string[] }>(
        '/salaries/import-sheet',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
  },

  // Biometric Attendance Import (.xls / .xlsx)
  attendanceImport: {
    preview: (file: File, month?: number, year?: number) => {
      const formData = new FormData();
      formData.append('file', file);
      if (month) formData.append('month', String(month));
      if (year) formData.append('year', String(year));
      return fetcher<any>('/attendance-import/preview', {
        method: 'POST',
        body: formData,
      });
    },
    commit: (params: {
      file: File;
      month: number;
      year: number;
      allowOverwrite?: boolean;
      skipUnmatched?: boolean;
      manualMappings?: Record<string, string>;
    }) => {
      const formData = new FormData();
      formData.append('file', params.file);
      formData.append('month', String(params.month));
      formData.append('year', String(params.year));
      formData.append('allowOverwrite', String(Boolean(params.allowOverwrite)));
      formData.append('skipUnmatched', String(Boolean(params.skipUnmatched)));
      if (params.manualMappings && Object.keys(params.manualMappings).length > 0) {
        formData.append('manualMappings', JSON.stringify(params.manualMappings));
      }
      return fetcher<{
        batchId: string;
        matchedCount: number;
        skippedUnmatchedCount: number;
        committedRecordsCount: number;
        manualPunchCount: number;
        totalWorkedMinutes: number;
        totalWorkedFormatted: string;
        totalOvertimeMinutes: number;
        totalOvertimeFormatted: string;
      }>('/attendance-import/commit', {
        method: 'POST',
        body: formData,
      });
    },
    batches: () => fetcher<{ batches: any[] }>('/attendance-import/batches'),
    removePeriod: (month: number, year: number) =>
      fetcher<{
        month: number;
        year: number;
        deletedRecordsCount: number;
        deletedBatchesCount: number;
        resetSalaryCount: number;
        preservedPaidCount: number;
      }>(`/attendance-import/period${buildQueryString({ month, year })}`, {
        method: 'DELETE',
      }),
    records: (params: { month: number; year: number; userId?: string }) =>
      fetcher<{ records: any[] }>(`/attendance-import/records${buildQueryString(params)}`),
  },

  // Personal Calendar & Self-Reminders
  calendar: {
    list: (params?: { month?: number; year?: number; date?: string; upcoming?: boolean }) =>
      fetcher<{ events: any[] }>(`/calendar${buildQueryString(params)}`),
    create: (data: {
      title: string;
      description?: string;
      date: string;
      hasTime?: boolean;
      category?: string;
      reminderMinutes?: number;
      color?: string;
    }) =>
      fetcher<{ event: any }>('/calendar', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: string,
      data: Partial<{
        title: string;
        description?: string;
        date: string;
        hasTime?: boolean;
        category?: string;
        reminderMinutes?: number;
        color?: string;
      }>
    ) =>
      fetcher<{ event: any }>(`/calendar/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    toggleComplete: (id: string) =>
      fetcher<{ event: any }>(`/calendar/${id}/toggle-complete`, {
        method: 'PATCH',
      }),
    delete: (id: string) =>
      fetcher<{ message: string }>(`/calendar/${id}`, {
        method: 'DELETE',
      }),
  },

  // Company Holidays (GET all roles, POST/PUT/DELETE admin only)
  holidays: {
    list: (params?: { month?: number; year?: number }) =>
      fetcher<{
        holidays: Array<{
          id: string;
          holidayDate: string;
          reason: string;
          isPaid: boolean;
          createdBy?: string | null;
          createdAt?: string;
        }>;
        isMonthLocked?: boolean;
      }>(`/holidays${buildQueryString(params)}`),
    create: (data: { date?: string; dates?: string[]; reason: string; isPaid: boolean }) =>
      fetcher<{
        holidays: Array<{
          id: string;
          holidayDate: string;
          reason: string;
          isPaid: boolean;
        }>;
        recalculatedCount: number;
      }>('/holidays', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: string,
      data: { holidayDate?: string; reason?: string; isPaid?: boolean }
    ) =>
      fetcher<{
        holiday: {
          id: string;
          holidayDate: string;
          reason: string;
          isPaid: boolean;
        };
        recalculatedCount: number;
      }>(`/holidays/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetcher<{ message: string; recalculatedCount: number }>(`/holidays/${id}`, {
        method: 'DELETE',
      }),
  },

  // Leave & Holiday Permissions
  leaves: {
    list: (params?: { status?: string; myOnly?: boolean }) =>
      fetcher<{ leaves: any[] }>(`/leaves${buildQueryString(params)}`),
    create: (data: {
      applicantName?: string;
      leaveType?: string;
      startDate: string;
      endDate?: string;
      reason: string;
    }) =>
      fetcher<{ leave: any }>('/leaves', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    approve: (id: string) =>
      fetcher<{ leave: any }>(`/leaves/${id}/approve`, {
        method: 'PATCH',
      }),
    reject: (id: string, rejectionReason: string) =>
      fetcher<{ leave: any }>(`/leaves/${id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ rejectionReason }),
      }),
    requestCancel: (id: string, cancelReason: string, cancelDates?: string[]) =>
      fetcher<{ leave: any }>(`/leaves/${id}/cancel-request`, {
        method: 'POST',
        body: JSON.stringify({ cancelReason, ...(cancelDates && cancelDates.length > 0 ? { cancelDates } : {}) }),
      }),
    approveCancel: (id: string) =>
      fetcher<{ message: string }>(`/leaves/${id}/approve-cancel`, {
        method: 'PATCH',
      }),
    declineCancel: (id: string) =>
      fetcher<{ leave: any }>(`/leaves/${id}/decline-cancel`, {
        method: 'PATCH',
      }),
    delete: (id: string) =>
      fetcher<{ message: string }>(`/leaves/${id}`, {
        method: 'DELETE',
      }),
  },

  // Conversations & Chat
  conversations: {
    list: () => fetcher<{ conversations: any[]; totalUnread?: number }>('/conversations'),
    getOrCreateDirect: (targetUserId: string) =>
      fetcher<{ conversation: any }>('/conversations/direct', { method: 'POST', body: JSON.stringify({ targetUserId }) }),
    createGroup: (data: { title: string; memberIds: string[] }) =>
      fetcher<{ conversation: any }>('/conversations/group', { method: 'POST', body: JSON.stringify(data) }),
    addMembers: (id: string, userIds: string[]) =>
      fetcher<{ conversation: any }>(`/conversations/${id}/members`, { method: 'POST', body: JSON.stringify({ userIds }) }),
    leave: (id: string) =>
      fetcher<{ message: string }>(`/conversations/${id}/leave`, { method: 'POST' }),
    getMessages: (id: string, page = 1, limit = 30) =>
      fetcher<{ messages: any[]; pagination: any }>(`/conversations/${id}/messages?page=${page}&limit=${limit}`),
    getMedia: (id: string) => fetcher<{ messages: any[] }>(`/conversations/${id}/media`),
    markAsRead: (id: string) => fetcher<{ success: boolean }>(`/conversations/${id}/read`, { method: 'POST' }),
    sendMessage: (id: string, data: { content: string; attachmentUrl?: string; replyToId?: string }) =>
      fetcher<{ message: any }>(`/conversations/${id}/messages`, { method: 'POST', body: JSON.stringify(data) }),
    react: (conversationId: string, messageId: string, emoji: string) =>
      fetcher<{ messageId: string; reactions: any[] }>(`/conversations/${conversationId}/messages/${messageId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }),
    editMessage: (conversationId: string, messageId: string, content: string) =>
      fetcher<{ message: any }>(`/conversations/${conversationId}/messages/${messageId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      }),
    deleteMessage: (conversationId: string, messageId: string, mode: 'for_me' | 'for_everyone') =>
      fetcher<{ mode: string; messageId?: string; message?: any }>(`/conversations/${conversationId}/messages/${messageId}`, {
        method: 'DELETE',
        body: JSON.stringify({ mode }),
      }),
    togglePin: (conversationId: string, messageId: string) =>
      fetcher<{ message: any; isPinned: boolean }>(
        `/conversations/${conversationId}/messages/${messageId}/pin`,
        { method: 'PATCH' }
      ),
    forward: (conversationId: string, data: { messageId: string; targetConversationIds: string[] }) =>
      fetcher<{ messages: any[]; count: number }>(
        `/conversations/${conversationId}/messages/forward`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    getUserAuditChat: (user1Id: string, user2Id: string) =>
      fetcher<{
        conversation: any;
        user1: any;
        user2: any;
        messages: any[];
        totalMessages: number;
      }>(
        `/conversations/admin/audit-chat?user1Id=${encodeURIComponent(user1Id)}&user2Id=${encodeURIComponent(user2Id)}`
      ),
  },

  // Notifications
  notifications: {
    badges: (force = false) => {
      const now = Date.now();
      if (!force && badgesCache && now - badgesCache.fetchedAt < 15000) {
        return Promise.resolve(badgesCache.data);
      }
      if (!force && badgesInFlight) {
        return badgesInFlight;
      }
      badgesInFlight = fetcher<{
        unreadNotifications: number;
        unreadAnnouncements: number;
        unreadChats: number;
        unreadTasks?: number;
        unreadReports?: number;
        unreadLeaves?: number;
        unreadCalendar?: number;
        unreadTeam?: number;
        pendingApprovals: number;
      }>('/notifications/badges')
        .then((data) => {
          badgesCache = { data, fetchedAt: Date.now() };
          return data;
        })
        .finally(() => {
          badgesInFlight = null;
        });
      return badgesInFlight;
    },
    list: (params?: { page?: number; limit?: number; unreadOnly?: boolean; type?: string; search?: string }) =>
      fetcher<{
        notifications: any[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
        unreadCount: number;
      }>(`/notifications${buildQueryString(params)}`),
    markRead: (id: string) => fetcher<{ message: string; unreadCount: number }>(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: (category?: string) =>
      fetcher<{ message: string; unreadCount: number }>('/notifications/read-all', {
        method: 'POST',
        body: JSON.stringify(category ? { category } : {}),
      }),
    delete: (id: string) => fetcher<{ message: string; unreadCount: number }>(`/notifications/${id}`, { method: 'DELETE' }),
    clearAll: () => fetcher<{ message: string }>('/notifications/clear-all', { method: 'DELETE' }),
    getPreferences: () => fetcher<{ preferences: any }>('/notifications/preferences'),
    updatePreferences: (data: any) => fetcher<{ message: string; preferences: any }>('/notifications/preferences', { method: 'PUT', body: JSON.stringify(data) }),
    getVapidPublicKey: () => fetcher<{ publicKey: string }>('/notifications/push/public-key'),
    subscribePush: (data: { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string; deviceType?: string }) =>
      fetcher<{ message: string }>('/notifications/push/subscribe', { method: 'POST', body: JSON.stringify(data) }),
    unsubscribePush: (endpoint: string) =>
      fetcher<{ message: string }>('/notifications/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint }) }),
    sendTestPush: () => fetcher<{ message: string }>('/notifications/push/test', { method: 'POST' }),
  },

  // Announcements
  announcements: {
    list: () => fetcher<{ announcements: any[] }>('/announcements'),
    create: (data: any) => fetcher<{ announcement: any }>('/announcements', { method: 'POST', body: JSON.stringify(data) }),
    markRead: (id: string) => fetcher<{ message: string }>(`/announcements/${id}/read`, { method: 'POST' }),
    delete: (id: string) => fetcher<{ message: string }>(`/announcements/${id}`, { method: 'DELETE' }),
  },

  // Analytics
  analytics: {
    adminDashboard: () => fetcher<any>('/analytics/admin'),
    userDashboard: () => fetcher<any>('/analytics/user'),
  },

  // Audit Logs
  auditLogs: {
    list: (params?: { page?: number; limit?: number; entityType?: string; action?: string }) =>
      fetcher<{ logs: any[]; pagination: any }>(`/audit-logs${buildQueryString(params)}`),
  },

  // Uploads
  uploads: {
    upload: async (file: File, entityType = 'GENERAL', entityId?: string) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', entityType);
      if (entityId) formData.append('entityId', entityId);

      return fetcher<{ attachment: any }>('/uploads', {
        method: 'POST',
        body: formData,
      });
    },
    uploadWithProgress: (
      file: File,
      entityType = 'GENERAL',
      entityId?: string,
      onProgress?: (percent: number) => void
    ): Promise<{ attachment: any }> => {
      return new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('entityType', entityType);
        if (entityId) formData.append('entityId', entityId);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API_BASE_URL}/uploads`, true);
        xhr.withCredentials = true;
        const token = getStoredAuthToken();
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && onProgress) {
            onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300 && json.success) {
              resolve(json.data);
            } else {
              reject(new ApiError(json.error?.message || `Upload failed (${xhr.status})`, json.error?.details, xhr.status));
            }
          } catch {
            reject(new ApiError(`Upload failed (${xhr.status})`, undefined, xhr.status));
          }
        };
        xhr.onerror = () => reject(new ApiError('Network error during upload'));
        xhr.send(formData);
      });
    },
  },

  // Master Admin (Super Admin)
  masterAdmin: {
    getOverview: () =>
      fetcher<{
        totalAdmins: number;
        totalUsers: number;
        pendingAdminRequests: number;
        totalProjects: number;
        totalTasks: number;
        completedTasks: number;
        adminsOverview: any[];
        recentActivities: any[];
      }>('/master-admin/overview'),
    getAdmins: () => fetcher<{ admins: any[]; unassignedUsers?: any[] }>('/master-admin/admins'),
    getAdminWorkspace: (id: string) =>
      fetcher<{
        admin: any;
        stats: {
          totalUsers: number;
          activeUsers: number;
          suspendedUsers: number;
          totalProjects: number;
          totalTasks: number;
          completedTasks: number;
          inProgressTasks: number;
          todoTasks: number;
          inReviewTasks: number;
          overdueTasks: number;
        };
        users: any[];
        projects: any[];
        tasks: any[];
        activities: any[];
      }>(`/master-admin/admins/${id}/workspace`),
    getPendingRequests: () => fetcher<{ requests: any[] }>('/master-admin/requests'),
    getRequestHistory: (params?: { page?: number; limit?: number; search?: string; decision?: string }) =>
      fetcher<{
        history: any[];
        pagination: { page: number; limit: number; total: number; pages: number };
        summary: { total: number; approved: number; rejected: number; pending: number };
      }>(`/master-admin/requests/history${buildQueryString(params)}`),
    approveRequest: (id: string, data?: { role?: 'ADMIN' | 'USER'; adminId?: string }) =>
      fetcher<{ message: string; user: any }>(`/master-admin/requests/${id}/approve`, {
        method: 'POST',
        body: data ? JSON.stringify(data) : undefined,
      }),
    rejectRequest: (id: string) =>
      fetcher<{ message: string }>(`/master-admin/requests/${id}/reject`, { method: 'POST' }),
    getWatchDeck: () => fetcher<{ projects: any[]; tasks: any[] }>('/master-admin/watch'),
    updateAdminStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
      fetcher<{ message: string; admin: any }>(`/master-admin/admins/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    assignUser: (userId: string, adminId: string | null) =>
      fetcher<{ message: string; user: any }>(`/master-admin/users/${userId}/assign-admin`, {
        method: 'PATCH',
        body: JSON.stringify({ adminId }),
      }),
    getActivities: (params?: { page?: number; limit?: number }) =>
      fetcher<{ activities: any[]; pagination: any }>(`/master-admin/activities${buildQueryString(params)}`),
    login: (data: { email: string; password: string }) =>
      fetcher<{ token: string; user: any }>('/master-admin/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getStatus: () =>
      fetcher<{ exists: boolean; masterAdminEmail: string | null; masterAdminName: string | null }>(
        '/master-admin/auth/status'
      ),
    setup: (data: { fullName: string; email: string; password: string; phone?: string; department?: string; jobTitle?: string }) =>
      fetcher<{ message: string; token: string; user: any }>('/master-admin/auth/setup', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getMasterAdmins: () => fetcher<{ masterAdmins: any[] }>('/master-admin/master-admins'),
    createMasterAdmin: (data: {
      fullName: string;
      email: string;
      password: string;
      masterPassword: string;
      phone?: string;
      department?: string;
      jobTitle?: string;
    }) =>
      fetcher<{ message: string; masterAdmin: any }>('/master-admin/create-master-admin', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    promoteToMasterAdmin: (data: { targetAdminId: string; masterPassword: string }) =>
      fetcher<{ message: string; masterAdmin: any }>('/master-admin/promote-master-admin', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    transferOwnership: (data: { targetAdminId: string; password: string }) =>
      fetcher<{ message: string; previousMasterAdmin: any; newMasterAdmin: any }>(
        '/master-admin/transfer-ownership',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    getAllUsers: (params?: { page?: number; limit?: number; search?: string; role?: string; status?: string }) =>
      fetcher<{ users: any[]; pagination: any }>(`/master-admin/all-users${buildQueryString(params)}`),
    updateUserStatus: (id: string, status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED') =>
      fetcher<{ user: any }>(`/master-admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deleteUser: (id: string) =>
      fetcher<{ message: string }>(`/master-admin/users/${id}`, { method: 'DELETE' }),
    broadcastAnnouncement: (data: { title: string; content: string; priority?: 'NORMAL' | 'URGENT' }) =>
      fetcher<{ announcement: any }>('/master-admin/announcements/broadcast', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getBroadcastAnnouncements: () =>
      fetcher<{ announcements: any[] }>('/master-admin/announcements'),
    deleteBroadcastAnnouncement: (id: string) =>
      fetcher<{ message: string }>(`/announcements/${id}`, { method: 'DELETE' }),
  },

  // Task Board (Isolated New Feature)
  taskBoard: {
    titles: (q?: string) =>
      fetcher<Array<{ id: string; title: string; normalizedTitle: string; createdAt: string }>>(
        `/task-board/titles${buildQueryString(q ? { q } : undefined)}`
      ),
    assignees: () =>
      fetcher<
        Array<{
          id: string;
          name: string;
          fullName: string;
          email: string;
          role: string;
          isSupervisor: boolean;
          department?: string | null;
        }>
      >('/task-board/assignees'),
    getSettings: () =>
      fetcher<{
        workspaceId: string;
        lowToMediumValue: number | null;
        lowToMediumUnit: 'DAYS' | 'HOURS';
        mediumToHighValue: number | null;
        mediumToHighUnit: 'DAYS' | 'HOURS';
        highToUrgentValue: number | null;
        highToUrgentUnit: 'DAYS' | 'HOURS';
        lowToMediumDaysValue: number | null;
        mediumToHighDaysValue: number | null;
        highToUrgentDaysValue: number | null;
        limitLow: number | null;
        limitMedium: number | null;
        limitHigh: number | null;
        limitUrgent: number | null;
        updatedById: string | null;
        updatedByName: string | null;
        updatedAt: string | null;
      }>('/task-board/settings'),
    updateSettings: (data: {
      lowToMediumValue: number | null;
      lowToMediumUnit: 'DAYS' | 'HOURS';
      mediumToHighValue: number | null;
      mediumToHighUnit: 'DAYS' | 'HOURS';
      highToUrgentValue: number | null;
      highToUrgentUnit: 'DAYS' | 'HOURS';
      lowToMediumDaysValue: number | null;
      mediumToHighDaysValue: number | null;
      highToUrgentDaysValue: number | null;
      limitLow: number | null;
      limitMedium: number | null;
      limitHigh: number | null;
      limitUrgent: number | null;
    }) =>
      fetcher<any>('/task-board/settings', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    list: (params?: { tab?: 'assigned' | 'created' | 'reassigned' | 'all'; status?: string; priority?: string; q?: string }) =>
      fetcher<any[]>(`/task-board/tasks${buildQueryString(params)}`),
    get: (id: string) => fetcher<any>(`/task-board/tasks/${id}`),
    create: (data: {
      title?: string;
      projectId?: string | null;
      priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
      dueAt: string;
      assigneeId?: string;
      items: Array<{ text: string; remark?: string; assigneeId: string; dueAt?: string; allottedMinutes?: number }>;
    }) =>
      fetcher<any>('/task-board/tasks', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetcher<any>(`/task-board/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    submitReport: (
      id: string,
      data: {
        summary: string;
        attachments?: Array<{ fileUrl: string; fileName: string; fileSize?: number; mimeType?: string }>;
      }
    ) =>
      fetcher<{ id: string }>(`/task-board/tasks/${id}/reports`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateReport: (
      id: string,
      reportId: string,
      data: {
        summary: string;
        attachments?: Array<{ fileUrl: string; fileName: string; fileSize?: number; mimeType?: string }>;
      }
    ) =>
      fetcher<{ id: string }>(`/task-board/tasks/${id}/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    deleteReport: (id: string, reportId: string) =>
      fetcher<{ message: string }>(`/task-board/tasks/${id}/reports/${reportId}`, {
        method: 'DELETE',
      }),
    delete: (id: string) =>
      fetcher<{ message: string }>(`/task-board/tasks/${id}`, {
        method: 'DELETE',
      }),
  },
};

