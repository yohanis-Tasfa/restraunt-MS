import apiClient, { unwrapData, unwrapList } from './client';

export interface Role {
  id: string;
  name: string;
  description?: string;
  permissions?: string[];
}

export interface Branch {
  id: string;
  name: string;
  address?: string;
  phone?: string;
}

export type UserBranch = Branch;

export interface UserEmployee {
  id: string;
  employeeCode: string;
  position: string;
  department: string;
  salary: number;
  bankAccount?: string | null;
}

export interface AppUser {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  isActive: boolean;
  isLocked: boolean;
  lastLogin?: string | null;
  createdAt: string;
  updatedAt?: string;
  role: Role;
  restaurant?: { id: string; name: string };
  branch?: UserBranch | null;
  employee?: UserEmployee | null;
}

export interface CreateUserData {
  email: string;
  username?: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roleId: string;
  restaurantId?: string;
  branchId?: string;
  bankAccount?: string;
  salary?: number;
  employeeCode?: string;
  sendEmail?: boolean;
}

export interface UpdateUserData {
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  roleId?: string;
  branchId?: string;
  isActive?: boolean;
  isLocked?: boolean;
  bankAccount?: string;
  salary?: number;
  employeeCode?: string;
  sendEmail?: boolean;
}

export const usersApi = {
  getAll: async (params?: { search?: string; roleId?: string; status?: string; page?: number; limit?: number }) => {
    const cleanParams: Record<string, any> = {};
    if (params?.search) cleanParams.search = params.search;
    if (params?.roleId) cleanParams.roleId = params.roleId;
    if (params?.status) cleanParams.status = params.status;
    if (params?.page) cleanParams.page = params.page;
    if (params?.limit) cleanParams.limit = params.limit;

    const res: any = await apiClient.get('/users', { params: cleanParams });
    const payload = res?.data || res;
    const users = Array.isArray(payload) ? payload : (payload?.users || []);
    const pagination = payload?.pagination || { total: users.length, page: 1, limit: 50, pages: 1 };
    return {
      users: users as AppUser[],
      pagination,
    };
  },

  getById: async (id: string) => {
    return unwrapData<AppUser>(await apiClient.get(`/users/${id}`));
  },

  create: async (data: CreateUserData) => {
    return unwrapData(await apiClient.post('/users', data));
  },

  update: async (id: string, data: UpdateUserData) => {
    return unwrapData(await apiClient.put(`/users/${id}`, data));
  },

  delete: async (id: string) => {
    return unwrapData(await apiClient.delete(`/users/${id}`));
  },

  resetPassword: async (id: string, newPassword?: string, sendEmail: boolean = true) => {
    return unwrapData(await apiClient.post(`/users/${id}/reset-password`, { newPassword, sendEmail }));
  },

  sendCredentials: async (id: string, tempPassword?: string) => {
    return unwrapData(await apiClient.post(`/users/${id}/send-credentials`, { tempPassword }));
  },

  updateStatus: async (id: string, status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'UNLOCKED') => {
    return unwrapData(await apiClient.patch(`/users/${id}/status`, { status }));
  },

  getAllRoles: async () => {
    return unwrapList<Role>(await apiClient.get('/users/roles/all'));
  },

  getBranches: async () => {
    const res: any = await apiClient.get('/branches');
    const data = res?.data || res;
    return (Array.isArray(data) ? data : []) as Branch[];
  },
};
