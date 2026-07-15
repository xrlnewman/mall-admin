<template>
  <div class="login-page">
    <div class="login-bg">
      <span v-for="n in 6" :key="n" :class="`bubble bubble-${n}`" />
    </div>

    <div class="login-wrap">
      <div class="brand-side">
        <div class="brand-name">
          <el-icon :size="36"><Shop /></el-icon>
          <span>Mall Admin</span>
        </div>
        <p class="brand-tagline">商城后台管理 — 平台 + 商户双角色</p>
        <ul class="brand-features">
          <li><el-icon><Check /></el-icon> 平台审核、结算、提现一体化</li>
          <li><el-icon><Check /></el-icon> 商户商品、订单、促销全管理</li>
          <li><el-icon><Check /></el-icon> 系统配置 / 物流公司 / 会员等级</li>
        </ul>
      </div>

      <el-card class="login-box" shadow="never">
        <h2>欢迎登录</h2>
        <p class="muted">请选择身份并输入账号密码</p>
        <el-radio-group v-model="role" class="role-switch">
          <el-radio-button value="admin">平台管理员</el-radio-button>
          <el-radio-button value="merchant">商户</el-radio-button>
        </el-radio-group>
        <el-form @submit.prevent="submit" :model="form">
          <el-form-item>
            <el-input
              v-model="form.username"
              :placeholder="role === 'admin' ? 'admin' : 'merchant1'"
              :prefix-icon="User"
              size="large"
            />
          </el-form-item>
          <el-form-item>
            <el-input
              v-model="form.password"
              type="password"
              show-password
              placeholder="请输入密码"
              :prefix-icon="Lock"
              size="large"
              @keyup.enter="submit"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" size="large" native-type="submit" :loading="loading" style="width:100%">
              登 录
            </el-button>
          </el-form-item>
        </el-form>
        <p class="muted center">演示：平台 admin / admin123　·　商户 merchant1 / merchant123</p>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Shop, User, Lock, Check } from '@element-plus/icons-vue';
import { useUserStore } from '@/stores/user';

const router = useRouter();
const route = useRoute();
const user = useUserStore();
const role = ref('admin');
const form = ref({ username: '', password: '' });
const loading = ref(false);

async function submit() {
  if (!form.value.username || !form.value.password) return ElMessage.error('请填写账号密码');
  loading.value = true;
  try {
    await user.login(role.value, form.value);
    ElMessage.success('登录成功');
    router.replace(route.query.redirect || '/dashboard');
  } catch { /* 错误提示已由 request 拦截器统一弹出 */ } finally { loading.value = false; }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 50%, #6366f1 100%);
  position: relative;
  overflow: hidden;
}
.login-bg { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.bubble {
  position: absolute; border-radius: 50%;
  background: rgba(255,255,255,0.08);
  animation: float 18s ease-in-out infinite;
}
.bubble-1 { width: 220px; height: 220px; top: 10%; left: 8%; animation-delay: 0s; }
.bubble-2 { width: 140px; height: 140px; top: 70%; left: 20%; animation-delay: -4s; }
.bubble-3 { width: 300px; height: 300px; top: 30%; right: 15%; animation-delay: -7s; }
.bubble-4 { width: 90px; height: 90px; bottom: 18%; right: 35%; animation-delay: -10s; }
.bubble-5 { width: 180px; height: 180px; bottom: 8%; right: 5%; animation-delay: -13s; }
.bubble-6 { width: 60px; height: 60px; top: 18%; left: 38%; animation-delay: -2s; }
@keyframes float {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50%      { transform: translateY(-22px) rotate(180deg); }
}

.login-wrap {
  display: flex;
  align-items: center;
  background: rgba(255,255,255,0.06);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.20);
  gap: 32px;
  z-index: 2;
}

.brand-side {
  width: 360px;
  padding: 24px;
  color: #fff;
}
@media (max-width: 768px) {
  .brand-side { display: none; }
}
.brand-name { display: flex; align-items: center; gap: 10px; font-size: 26px; font-weight: 700; letter-spacing: 0.5px; }
.brand-tagline { margin: 16px 0 28px; font-size: 14px; opacity: 0.9; }
.brand-features { list-style: none; padding: 0; margin: 0; }
.brand-features li {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0; font-size: 13px; opacity: 0.95;
}

.login-box {
  width: 380px;
  padding: 20px 28px 24px;
  border-radius: 14px !important;
  border: 0 !important;
}
.login-box :deep(.el-card__body) { padding: 0; }
.login-box h2 { text-align: left; margin: 0 0 6px; color: #1f2d3d; font-size: 22px; }
.muted { color: #8492a6; font-size: 13px; margin: 0 0 18px; }
.muted.center { text-align: center; }
.role-switch { display: flex; justify-content: stretch; margin-bottom: 18px; }
.role-switch :deep(.el-radio-button) { flex: 1; }
.role-switch :deep(.el-radio-button__inner) { width: 100%; }
</style>
