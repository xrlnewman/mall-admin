import { createRouter, createWebHashHistory } from 'vue-router';
import {
  DataLine, Shop, Money, CreditCard, Goods, List, Box, Document, Tickets,
  OfficeBuilding, User, Avatar, Wallet, TrendCharts, Odometer,
  Setting, Medal, Van, Present, Trophy, Reading,
  Files, Sell, Ticket, Brush, Lock, UserFilled,
} from '@element-plus/icons-vue';
import { useUserStore } from '@/stores/user';

/*
 * 路由 path 风格统一：
 *   - 平台端：/admin/xxx
 *   - 商户端：/merchant/xxx
 *   - 公共：/dashboard / /reports
 *   children 全部使用绝对路径，避免相对/绝对混用导致 menu 拼接错位。
 */
const routes = [
  { path: '/login', component: () => import('@/views/Login.vue'), meta: { title: '登录', hidden: true } },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    redirect: '/dashboard',
    meta: { auth: true },
    children: [
      { path: '/dashboard', name: 'Dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '仪表盘', icon: DataLine } },

      // 平台端
      { path: '/admin/dashboard', name: 'platform-dashboard', component: () => import('@/views/platform/Dashboard.vue'), meta: { title: '运营大屏', icon: Odometer, role: 'admin' } },
      { path: '/admin/merchants', name: 'Merchants', component: () => import('@/views/platform/Merchants.vue'), meta: { title: '商户管理', icon: Shop, role: 'admin' } },
      { path: '/admin/settlements', name: 'Settlements', component: () => import('@/views/platform/Settlements.vue'), meta: { title: '结算管理', icon: Money, role: 'admin' } },
      { path: '/admin/withdrawals', name: 'Withdrawals', component: () => import('@/views/platform/Withdrawals.vue'), meta: { title: '提现审核', icon: CreditCard, role: 'admin' } },
      { path: '/admin/system-configs', name: 'platform-system-configs', component: () => import('@/views/platform/SystemConfigs.vue'), meta: { title: '系统配置', icon: Setting, role: 'admin' } },
      { path: '/admin/member-levels', name: 'platform-member-levels', component: () => import('@/views/platform/MemberLevels.vue'), meta: { title: '会员等级', icon: Medal, role: 'admin' } },
      { path: '/admin/logistics-companies', name: 'platform-logistics-companies', component: () => import('@/views/platform/LogisticsCompanies.vue'), meta: { title: '物流公司', icon: Van, role: 'admin' } },
      { path: '/admin/points-products', name: 'platform-points-products', component: () => import('@/views/platform/PointsProducts.vue'), meta: { title: '积分商品', icon: Present, role: 'admin' } },
      { path: '/admin/lottery', name: 'platform-lottery', component: () => import('@/views/platform/Lottery.vue'), meta: { title: '抽奖活动', icon: Trophy, role: 'admin' } },
      { path: '/admin/topics', name: 'platform-topics', component: () => import('@/views/platform/Topics.vue'), meta: { title: '专题管理', icon: Reading, role: 'admin' } },
      { path: '/admin/accounts', name: 'platform-accounts', component: () => import('@/views/platform/AccountManagement.vue'), meta: { title: '账号管理', icon: UserFilled, role: 'admin' } },
      { path: '/admin/roles', name: 'platform-roles', component: () => import('@/views/platform/RoleManagement.vue'), meta: { title: '角色权限', icon: Lock, role: 'admin' } },

      // 商户端
      { path: '/merchant/products', name: 'Products', component: () => import('@/views/merchant/Products.vue'), meta: { title: '商品管理', icon: Goods, role: 'merchant' } },
      { path: '/merchant/products/edit/:id?', name: 'ProductEdit', component: () => import('@/views/merchant/ProductEdit.vue'), meta: { title: '编辑商品', role: 'merchant', hidden: true } },
      { path: '/merchant/mall-orders', name: 'MallOrders', component: () => import('@/views/merchant/MallOrders.vue'), meta: { title: '商城订单', icon: List, role: 'merchant' } },
      { path: '/merchant/mall-orders/:id', name: 'MallOrderDetail', component: () => import('@/views/merchant/MallOrderDetail.vue'), meta: { title: '订单详情', role: 'merchant', hidden: true } },
      { path: '/merchant/stocks', name: 'Stocks', component: () => import('@/views/merchant/Stocks.vue'), meta: { title: '库存', icon: Box, role: 'merchant' } },
      { path: '/merchant/purchase-orders', name: 'Purchases', component: () => import('@/views/merchant/Purchases.vue'), meta: { title: '采购单', icon: Document, role: 'merchant' } },
      { path: '/merchant/sales-orders', name: 'Sales', component: () => import('@/views/merchant/Sales.vue'), meta: { title: '销售单', icon: Tickets, role: 'merchant' } },
      { path: '/merchant/warehouses', name: 'Warehouses', component: () => import('@/views/merchant/Warehouses.vue'), meta: { title: '仓库', icon: OfficeBuilding, role: 'merchant' } },
      { path: '/merchant/suppliers', name: 'Suppliers', component: () => import('@/views/merchant/Suppliers.vue'), meta: { title: '供应商', icon: User, role: 'merchant' } },
      { path: '/merchant/customers', name: 'Customers', component: () => import('@/views/merchant/Customers.vue'), meta: { title: '客户', icon: Avatar, role: 'merchant' } },
      { path: '/merchant/withdraw', name: 'MerchantWithdraw', component: () => import('@/views/merchant/Withdraw.vue'), meta: { title: '我要提现', icon: Wallet, role: 'merchant' } },
      { path: '/merchant/batch-shipment', name: 'merchant-batch-shipment', component: () => import('@/views/merchant/BatchShipment.vue'), meta: { title: '批量发货', icon: Files, role: 'merchant' } },
      { path: '/merchant/promotions', name: 'merchant-promotions', component: () => import('@/views/merchant/Promotions.vue'), meta: { title: '促销活动', icon: Sell, role: 'merchant' } },
      { path: '/merchant/coupons', name: 'merchant-coupons', component: () => import('@/views/merchant/Coupons.vue'), meta: { title: '优惠券', icon: Ticket, role: 'merchant' } },
      { path: '/merchant/shop-decor', name: 'merchant-shop-decor', component: () => import('@/views/merchant/ShopDecor.vue'), meta: { title: '店铺装修', icon: Brush, role: 'merchant' } },
      { path: '/merchant/shipping-templates', name: 'merchant-shipping-templates', component: () => import('@/views/merchant/ShippingTemplates.vue'), meta: { title: '运费模板', icon: Van, role: 'merchant' } },

      // 通用（平台 / 商户共用，按 user.role 展示不同报表）
      { path: '/reports', name: 'Reports', component: () => import('@/views/Reports.vue'), meta: { title: '报表', icon: TrendCharts } },
    ],
  },
];

const router = createRouter({ history: createWebHashHistory(), routes });

router.beforeEach((to, from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - Mall Admin` : 'Mall Admin';
  const user = useUserStore();
  // 1. 需登录页未登录 → 跳登录
  if (to.matched.some(r => r.meta?.auth) && !user.token) {
    if (to.path === '/login') return next();
    return next({ path: '/login', query: { redirect: to.fullPath } });
  }
  // 2. 角色校验：商户不能访问 admin 路由，反之亦然
  if (to.meta?.role && user.token) {
    if (!user.role) {
      // 角色丢失（刷新后 store 未恢复），强制重新登录
      user.logout();
      return next({ path: '/login', query: { redirect: to.fullPath } });
    }
    if (user.role !== to.meta.role) {
      return next({ path: '/dashboard' });
    }
  }
  next();
});

export default router;
