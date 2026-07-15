import axios from 'axios';
import { ElMessage } from 'element-plus';
import router from '@/router';
import { useUserStore } from '@/stores/user';

const request = axios.create({ baseURL: '/api', timeout: 30000 });

request.interceptors.request.use(config => {
  const user = useUserStore();
  if (user.token) config.headers.Authorization = `Bearer ${user.token}`;
  // 根据当前角色动态切 prefix（role 缺失时拒绝请求，避免越权）
  const role = user.role;
  if (!config.url.startsWith('/admin') && !config.url.startsWith('/merchant') && !config.url.startsWith('/auth')) {
    if (!role) {
      ElMessage.error('用户角色丢失，请重新登录');
      user.logout();
      router.push('/login');
      return Promise.reject(new axios.Cancel('Missing user role'));
    }
    const prefix = role === 'admin' ? 'admin' : (role === 'merchant' ? 'merchant' : role);
    config.url = `/${prefix}${config.url}`;
  }
  return config;
});

request.interceptors.response.use(
  res => {
    const body = res.data;
    // 兼容两种后端格式：
    //  ① 统一包装 { code, message, data } —— code===0 取 data，否则报错
    //  ② Laravel apiResource / 裸数组 / 分页器对象（无 code 字段）—— 直接返回，交给页面 resp.js 解析
    if (body && typeof body === 'object' && !Array.isArray(body) && 'code' in body) {
      if (body.code === 0) return body.data;
      ElMessage.error(body.message || '请求失败');
      return Promise.reject(new Error(body.message));
    }
    return body;
  },
  err => {
    if (axios.isCancel?.(err)) return Promise.reject(err);
    if (err.response?.status === 401) {
      useUserStore().logout();
      if (router.currentRoute.value.path !== '/login') {
        router.push({ path: '/login', query: { redirect: router.currentRoute.value.fullPath } });
      }
      ElMessage.error('未登录或登录过期');
    } else if (err.response?.status === 422) {
      const errors = err.response.data?.errors || {};
      const first = Object.values(errors)[0]?.[0] || err.response.data?.message;
      ElMessage.error(first || '参数错误');
    } else {
      ElMessage.error(err.message || '网络异常');
    }
    return Promise.reject(err);
  }
);

export default request;
