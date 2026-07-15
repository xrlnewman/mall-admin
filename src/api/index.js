import request from '@/utils/request';

// 通用 auth（admin 和 merchant 都用 AuthController）
export const authApi = {
  login: data => request.post('/auth/login', data),
  me: () => request.get('/auth/me'),
  logout: () => request.post('/auth/logout'),
};

// =========== 平台端 ===========
export const merchantApi = {
  list: params => request.get('/admin/merchants', { params }),
  create: data => request.post('/admin/merchants', data),
  detail: id => request.get(`/admin/merchants/${id}`),
  update: (id, data) => request.put(`/admin/merchants/${id}`, data),
  audit: (id, data) => request.post(`/admin/merchants/${id}/audit`, data),
  suspend: (id, reason) => request.post(`/admin/merchants/${id}/suspend`, { reason }),
};
export const settlementApi = {
  list: params => request.get('/admin/settlements', { params }),
  run: data => request.post('/admin/settlements/run', data),
  confirm: id => request.post(`/admin/settlements/${id}/confirm`),
  withdrawals: params => request.get('/admin/withdrawals', { params }),
  approveWithdrawal: (id, data) => request.post(`/admin/withdrawals/${id}/approve`, data),
  payWithdrawal: id => request.post(`/admin/withdrawals/${id}/pay`),
};

// =========== 商户端 ===========
export const merchantHomeApi = {
  dashboard: () => request.get('/merchant/dashboard'),
  info: () => request.get('/merchant/info'),
  withdraw: data => request.post('/merchant/withdraw', data),
};
export const warehouseApi = {
  list: params => request.get('/merchant/warehouses', { params }),
  create: data => request.post('/merchant/warehouses', data),
  update: (id, data) => request.put(`/merchant/warehouses/${id}`, data),
  remove: id => request.delete(`/merchant/warehouses/${id}`),
};
export const supplierApi = {
  list: params => request.get('/merchant/suppliers', { params }),
  create: data => request.post('/merchant/suppliers', data),
  update: (id, data) => request.put(`/merchant/suppliers/${id}`, data),
  remove: id => request.delete(`/merchant/suppliers/${id}`),
};
export const customerApi = {
  list: params => request.get('/merchant/customers', { params }),
  create: data => request.post('/merchant/customers', data),
  update: (id, data) => request.put(`/merchant/customers/${id}`, data),
  remove: id => request.delete(`/merchant/customers/${id}`),
};
export const productApi = {
  list: params => request.get('/merchant/products', { params }),
  detail: id => request.get(`/merchant/products/${id}`),
  create: data => request.post('/merchant/products', data),
  update: (id, data) => request.put(`/merchant/products/${id}`, data),
  remove: id => request.delete(`/merchant/products/${id}`),
  categoryTree: () => request.get('/merchant/products/category-tree'),
};
export const stockApi = {
  list: params => request.get('/merchant/stocks', { params }),
  movements: params => request.get('/merchant/stocks/movements', { params }),
  lowStock: params => request.get('/merchant/stocks/low-stock', { params }),
  manualIn: data => request.post('/merchant/stocks/manual-in', data),
  manualOut: data => request.post('/merchant/stocks/manual-out', data),
};
export const purchaseApi = {
  list: params => request.get('/merchant/purchase-orders', { params }),
  create: data => request.post('/merchant/purchase-orders', data),
  detail: id => request.get(`/merchant/purchase-orders/${id}`),
  confirm: id => request.post(`/merchant/purchase-orders/${id}/confirm`),
  receive: id => request.post(`/merchant/purchase-orders/${id}/receive`),
};
export const salesApi = {
  list: params => request.get('/merchant/sales-orders', { params }),
  create: data => request.post('/merchant/sales-orders', data),
  detail: id => request.get(`/merchant/sales-orders/${id}`),
  confirm: id => request.post(`/merchant/sales-orders/${id}/confirm`),
  ship: id => request.post(`/merchant/sales-orders/${id}/ship`),
};
export const mallOrderApi = {
  list: params => request.get('/merchant/mall-orders', { params }),
  detail: id => request.get(`/merchant/mall-orders/${id}`),
  ship: (id, data) => request.post(`/merchant/mall-orders/${id}/ship`, data),
  updateRemark: (id, remark) => request.post(`/merchant/mall-orders/${id}/remark`, { merchant_remark: remark }),
};

// 报表（平台/商户共用）
export const reportApi = {
  // 平台端
  dashboard: () => request.get('/admin/reports/dashboard'),
  adminSales: params => request.get('/admin/reports/sales', { params }),
  // 商户端
  merchantSales: params => request.get('/merchant/reports/sales', { params }),
  merchantStock: params => request.get('/merchant/reports/stock', { params }),
  merchantProfit: params => request.get('/merchant/reports/profit', { params }),
};

// 平台运营大屏（DashboardController，role: platform-admin|platform-operator）
export const dashboardApi = {
  overview: () => request.get('/admin/dashboard/overview'),
  gmvTrend: params => request.get('/admin/dashboard/gmv-trend', { params }),
  userFunnel: () => request.get('/admin/dashboard/user-funnel'),
  topMerchants: params => request.get('/admin/dashboard/top-merchants', { params }),
  topProducts: params => request.get('/admin/dashboard/top-products', { params }),
};

// 系统管理：角色 / 权限（平台）
export const roleApi = {
  list: () => request.get('/admin/roles'),
  permissions: () => request.get('/admin/roles/permissions'),
  create: data => request.post('/admin/roles', data),
  update: (id, data) => request.put(`/admin/roles/${id}`, data),
  remove: id => request.delete(`/admin/roles/${id}`),
};

// 系统管理：账号（平台）
export const accountApi = {
  list: params => request.get('/admin/accounts', { params }),
  create: data => request.post('/admin/accounts', data),
  update: (id, data) => request.put(`/admin/accounts/${id}`, data),
  remove: id => request.delete(`/admin/accounts/${id}`),
  resetPassword: (id, password) => request.post(`/admin/accounts/${id}/reset-password`, { password }),
};
