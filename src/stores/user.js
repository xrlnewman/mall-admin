import { defineStore } from 'pinia';
import { authApi } from '@/api';

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('admin_token') || '',
    role: localStorage.getItem('admin_role') || '',  // admin / merchant
    info: JSON.parse(localStorage.getItem('admin_info') || 'null'),
    permissions: JSON.parse(localStorage.getItem('admin_perms') || '[]'),
  }),
  getters: {
    isPlatform: s => s.role === 'admin',
    isMerchant: s => s.role === 'merchant',
  },
  actions: {
    setSession({ token, user, roles, permissions, role }) {
      this.token = token;
      this.role = role;
      this.info = user;
      this.permissions = permissions || [];
      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_role', role);
      localStorage.setItem('admin_info', JSON.stringify(user));
      localStorage.setItem('admin_perms', JSON.stringify(permissions || []));
    },
    async login(role, data) {
      // 登录请求需要走对应 prefix
      const res = await import('@/utils/request').then(m => m.default.post(`/${role}/auth/login`, data));
      this.setSession({ ...res, role });
      return res;
    },
    logout() {
      this.token = ''; this.role = ''; this.info = null; this.permissions = [];
      localStorage.clear();
    },
  },
});
