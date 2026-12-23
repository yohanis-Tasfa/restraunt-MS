import axios from 'axios';
import toast from 'react-hot-toast';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to all requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle errors globally
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Only handle 401 auth errors globally on protected admin routes
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        window.location.href = '/admin/login';
        toast.error('Session expired. Please login again.');
      }
    }
    // Don't show generic error toast - let mutations handle it
    
    return Promise.reject(error);
  }
);

export default apiClient;

/**
 * Unwraps nested ApiResponse payloads returned by `apiClient`.
 */
export function unwrapData<T = any>(response: any): T {
  if (response && typeof response === 'object' && 'data' in response) {
    const inner = response.data;
    if (inner && typeof inner === 'object' && 'data' in inner && !Array.isArray(inner) && !('pagination' in inner)) {
      return inner.data as T;
    }
    return inner as T;
  }
  return response as T;
}

/**
 * Unwraps array results from direct, wrapped, or `{ data, pagination }` responses.
 */
export function unwrapList<T = any>(response: any, nestedKey?: string): T[] {
  const payload = response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  if (nestedKey && Array.isArray(payload?.[nestedKey])) return payload[nestedKey];
  if (Array.isArray(payload?.data)) return payload.data;
  if (nestedKey && Array.isArray(payload?.data?.[nestedKey])) return payload.data[nestedKey];
  return [];
}

/**
 * Uploads multipart FormData through the configured API client.
 */
export async function apiUpload<T = any>(url: string, formData: FormData): Promise<T> {
  return apiClient.post(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }) as unknown as Promise<T>;
}
