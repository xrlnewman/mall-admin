<template>
  <el-container class="layout">
    <!-- 侧边栏 -->
    <el-aside :width="collapsed ? '64px' : '220px'" class="aside">
      <div class="brand">
        <el-icon class="brand-icon" :size="22"><Shop /></el-icon>
        <span v-if="!collapsed" class="brand-name">Mall Admin</span>
      </div>
      <el-scrollbar class="menu-scroll">
        <el-menu
          :default-active="$route.path"
          router
          :collapse="collapsed"
          :collapse-transition="false"
          background-color="transparent"
          text-color="rgba(255,255,255,0.78)"
          active-text-color="#fff"
          class="aside-menu"
        >
          <template v-for="r in menuRoutes" :key="r.path">
            <el-menu-item v-if="!r.meta?.hidden" :index="r.path">
              <el-icon><component :is="r.meta.icon" /></el-icon>
              <template #title>{{ r.meta.title }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </el-scrollbar>
      <div class="aside-footer" v-if="!collapsed">
        <span class="dot online" />
        <span>系统运行中</span>
      </div>
    </el-aside>

    <el-container>
      <!-- 顶部 Header -->
      <el-header class="header">
        <div class="header-left">
          <el-icon class="collapse-btn" :size="18" @click="collapsed = !collapsed">
            <Fold v-if="!collapsed" /><Expand v-else />
          </el-icon>
          <el-breadcrumb separator="/" class="bread">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-for="(c, i) in crumbs" :key="i">{{ c }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="header-right">
          <el-tag :type="user.isPlatform ? 'primary' : 'success'" effect="plain" round size="default">
            {{ user.isPlatform ? '平台' : '商户' }}
          </el-tag>

          <el-tooltip content="刷新页面" placement="bottom">
            <el-icon class="icon-btn" @click="refresh"><Refresh /></el-icon>
          </el-tooltip>

          <el-popover :width="320" trigger="click" placement="bottom-end">
            <template #reference>
              <el-badge :value="notifications.length || ''" :hidden="!notifications.length" :max="9" class="icon-btn">
                <el-icon><Bell /></el-icon>
              </el-badge>
            </template>
            <div class="notify-header">通知中心</div>
            <div class="notify-list">
              <div v-for="(n, i) in notifications" :key="i" class="notify-item">
                <el-icon class="notify-icon" :class="n.type"><component :is="n.icon" /></el-icon>
                <div class="notify-body">
                  <div class="notify-title">{{ n.title }}</div>
                  <div class="notify-sub">{{ n.sub }}</div>
                </div>
              </div>
              <el-empty v-if="!notifications.length" description="暂无新通知" :image-size="60" />
            </div>
          </el-popover>

          <el-dropdown @command="onCommand">
            <span class="user">
              <el-avatar :size="32" class="user-avatar">{{ avatarInitial }}</el-avatar>
              <span class="user-name">{{ user.info?.name || user.info?.username || '管理员' }}</span>
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item :icon="User" disabled>
                  {{ user.isPlatform ? '平台管理员' : '商户后台' }}
                </el-dropdown-item>
                <el-dropdown-item divided :icon="HomeFilled" command="home">回到首页</el-dropdown-item>
                <el-dropdown-item :icon="SwitchButton" command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <!-- 主内容 -->
      <el-main class="main">
        <div class="main-inner">
          <router-view v-slot="{ Component, route }">
            <transition name="fade-slide" mode="out-in">
              <component :is="Component" :key="route.fullPath" />
            </transition>
          </router-view>
        </div>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useUserStore } from '@/stores/user';
import {
  Shop, Fold, Expand, ArrowDown, Bell, Refresh, User, HomeFilled, SwitchButton,
  CircleCheck, Warning, InfoFilled,
} from '@element-plus/icons-vue';

const router = useRouter();
const route = useRoute();
const user = useUserStore();
const collapsed = ref(false);

const menuRoutes = computed(() => {
  const all = router.getRoutes().filter(r => r.meta?.title && !r.meta?.hidden && r.path !== '/');
  return all.filter(r => !r.meta.role || r.meta.role === user.role);
});

const crumbs = computed(() => {
  const t = route.meta?.title;
  return t ? [t] : [];
});

const avatarInitial = computed(() => {
  const n = user.info?.name || user.info?.username || (user.isPlatform ? 'A' : 'M');
  return n.charAt(0).toUpperCase();
});

// 静态示例通知（后端接口可后续接入）
const notifications = ref([
  { type: 'warn', icon: Warning, title: '有 3 笔订单待发货', sub: '请尽快处理，避免超时' },
  { type: 'info', icon: InfoFilled, title: '系统升级公告', sub: '本周五凌晨例行维护' },
  { type: 'ok',   icon: CircleCheck, title: '本月结算已完成', sub: '可在结算页查看明细' },
]);

function refresh() {
  router.go(0);
}

function onCommand(cmd) {
  if (cmd === 'logout') { user.logout(); router.replace('/login'); }
  if (cmd === 'home') router.push('/dashboard');
}
</script>

<style scoped>
.layout { height: 100vh; }

.aside {
  background: linear-gradient(180deg, #1e2a47 0%, #1a2238 100%);
  transition: width 0.2s;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 2px 0 8px rgba(0, 21, 41, 0.06);
}
.brand {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #fff;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.5px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.brand-icon { color: #60a5fa; }
.brand-name { white-space: nowrap; }
.menu-scroll { flex: 1; }
.aside-menu { border-right: 0; }
.aside-menu :deep(.el-menu-item) {
  border-radius: 6px;
  margin: 4px 10px;
  height: 44px;
  line-height: 44px;
}
.aside-menu :deep(.el-menu-item:hover) {
  background: rgba(64, 158, 255, 0.12) !important;
  color: #fff !important;
}
.aside-menu :deep(.el-menu-item.is-active) {
  background: linear-gradient(90deg, #409eff 0%, #60a5fa 100%) !important;
  color: #fff !important;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.35);
}
.aside-menu :deep(.el-menu-item .el-icon) { font-size: 17px; }

.aside-footer {
  padding: 10px 16px;
  color: rgba(255,255,255,0.5);
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  border-top: 1px solid rgba(255,255,255,0.06);
}
.dot { width: 7px; height: 7px; border-radius: 50%; background: #999; }
.dot.online {
  background: #67c23a;
  box-shadow: 0 0 0 2px rgba(103, 194, 58, 0.25);
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 0 2px rgba(103, 194, 58, 0.25); }
  50% { box-shadow: 0 0 0 5px rgba(103, 194, 58, 0.10); }
}

.header {
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  border-bottom: 1px solid #ebeef5;
  box-shadow: 0 1px 4px rgba(0,21,41,0.04);
  z-index: 10;
}
.header-left { display: flex; align-items: center; gap: 16px; }
.collapse-btn {
  cursor: pointer;
  color: #4c5563;
  padding: 6px;
  border-radius: 6px;
  transition: background 0.2s;
}
.collapse-btn:hover { background: #f3f5f9; color: #409eff; }
.bread :deep(.el-breadcrumb__inner) { color: #4c5563; font-weight: 500; }
.bread :deep(.el-breadcrumb__item:last-child .el-breadcrumb__inner) { color: #1f2d3d; }

.header-right { display: flex; align-items: center; gap: 14px; }
.icon-btn {
  cursor: pointer;
  color: #4c5563;
  padding: 6px;
  border-radius: 6px;
  font-size: 18px;
  transition: background 0.2s, color 0.2s;
}
.icon-btn:hover { background: #f3f5f9; color: #409eff; }

.user {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border-radius: 20px;
  transition: background 0.2s;
}
.user:hover { background: #f3f5f9; }
.user-avatar { background: linear-gradient(135deg, #409eff, #5e72e4); color: #fff; font-weight: 600; }
.user-name { font-size: 14px; color: #1f2d3d; font-weight: 500; max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.main { background: #f3f5f9; padding: 0; overflow: auto; }
.main-inner { padding: 18px; min-height: calc(100vh - 56px); }

.fade-slide-enter-active, .fade-slide-leave-active { transition: opacity 0.2s, transform 0.2s; }
.fade-slide-enter-from { opacity: 0; transform: translateY(6px); }
.fade-slide-leave-to { opacity: 0; transform: translateY(-6px); }

.notify-header { font-size: 14px; font-weight: 600; padding: 4px 0 8px; border-bottom: 1px solid #ebeef5; margin-bottom: 8px; color: #1f2d3d; }
.notify-list { max-height: 320px; overflow-y: auto; }
.notify-item { display: flex; gap: 10px; padding: 10px 4px; border-bottom: 1px solid #f5f7fa; align-items: flex-start; }
.notify-item:last-child { border-bottom: 0; }
.notify-icon { font-size: 18px; margin-top: 2px; flex-shrink: 0; }
.notify-icon.warn { color: #e6a23c; }
.notify-icon.info { color: #409eff; }
.notify-icon.ok   { color: #67c23a; }
.notify-title { font-size: 13px; color: #1f2d3d; font-weight: 500; }
.notify-sub { font-size: 12px; color: #8492a6; margin-top: 2px; }
</style>
