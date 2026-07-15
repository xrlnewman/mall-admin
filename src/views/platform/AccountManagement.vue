<template>
  <div class="account-page">
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="账号总数" :value="total" sub="后台账号" icon="User" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="平台账号" :value="platformCount" sub="平台员工" icon="Avatar" theme="purple" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="商户账号" :value="merchantCount" sub="商户后台" icon="Shop" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已停用" :value="disabledCount" sub="禁止登录" icon="CircleClose" theme="orange" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title"><el-icon><User /></el-icon> 账号管理</span>
          <div class="hd-actions">
            <el-input v-model="keyword" placeholder="搜索 用户名 / 姓名" clearable :prefix-icon="Search" style="width: 220px" @keyup.enter="load" @clear="load" />
            <el-button type="primary" :icon="Plus" @click="add">新建账号</el-button>
          </div>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading">
        <el-table-column label="账号" min-width="160">
          <template #default="{ row }">
            <div class="acc-name">{{ row.name || '-' }}</div>
            <div class="text-muted">@{{ row.username }}</div>
          </template>
        </el-table-column>
        <el-table-column label="角色" min-width="180">
          <template #default="{ row }">
            <el-tag v-for="r in row.roles" :key="r" size="small" effect="light" style="margin-right: 4px">{{ roleLabel(r) }}</el-tag>
            <span v-if="!row.roles.length" class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column label="所属商户" min-width="140">
          <template #default="{ row }">{{ row.merchant_name || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'info'" effect="light" size="small">{{ row.status ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最后登录" width="170">
          <template #default="{ row }"><span class="text-muted">{{ fmt(row.last_login_at) }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="edit(row)">编辑</el-button>
            <el-button link type="warning" size="small" @click="resetPwd(row)">重置密码</el-button>
            <el-button v-if="row.username !== 'admin'" link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" :title="editing ? '编辑账号' : '新建账号'" width="520px" :close-on-click-modal="false">
      <el-form :model="form" label-width="84px">
        <el-form-item label="用户名"><el-input v-model="form.username" :disabled="!!editing" placeholder="登录用户名" /></el-form-item>
        <el-form-item label="姓名"><el-input v-model="form.name" /></el-form-item>
        <el-form-item v-if="!editing" label="初始密码"><el-input v-model="form.password" type="password" show-password placeholder="至少 6 位" /></el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.roles" multiple placeholder="选择角色" style="width: 100%">
            <el-option v-for="r in roleOptions" :key="r.name" :label="r.label" :value="r.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属商户">
          <el-select v-model="form.merchant_id" placeholder="平台账号留空" clearable filterable style="width: 100%">
            <el-option v-for="m in merchants" :key="m.id" :label="m.name" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item>
        <el-form-item label="手机号"><el-input v-model="form.phone" /></el-form-item>
        <el-form-item label="状态"><el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { User, Search, Plus } from '@element-plus/icons-vue';
import dayjs from 'dayjs';
import { accountApi, roleApi, merchantApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const total = ref(0);
const roleOptions = ref([]);
const merchants = ref([]);
const loading = ref(false);
const keyword = ref('');
const dialog = ref(false);
const saving = ref(false);
const editing = ref(null);
const emptyForm = () => ({ username: '', name: '', password: '', roles: [], merchant_id: null, email: '', phone: '', status: 1 });
const form = ref(emptyForm());

const fmt = t => (t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '从未登录');
const roleLabel = name => roleOptions.value.find(r => r.name === name)?.label || name;
const platformCount = computed(() => list.value.filter(u => u.roles.some(r => r.startsWith('platform'))).length);
const merchantCount = computed(() => list.value.filter(u => u.merchant_id).length);
const disabledCount = computed(() => list.value.filter(u => !u.status).length);

async function load() {
  loading.value = true;
  try {
    const res = await accountApi.list({ keyword: keyword.value, per_page: 50 });
    list.value = res.data || [];
    total.value = res.total ?? list.value.length;
  } finally { loading.value = false; }
}
onMounted(async () => {
  roleOptions.value = (await roleApi.list()) || [];
  try { merchants.value = (await merchantApi.list({ per_page: 200 })).data || []; } catch { merchants.value = []; }
  load();
});

function add() { editing.value = null; form.value = emptyForm(); dialog.value = true; }
function edit(row) {
  editing.value = row;
  form.value = { ...emptyForm(), ...row, roles: [...row.roles], password: '' };
  dialog.value = true;
}
async function save() {
  if (!form.value.username || !form.value.name) return ElMessage.warning('用户名和姓名必填');
  if (!editing.value && (!form.value.password || form.value.password.length < 6)) return ElMessage.warning('初始密码至少 6 位');
  saving.value = true;
  try {
    const payload = { name: form.value.name, email: form.value.email, phone: form.value.phone, status: form.value.status, merchant_id: form.value.merchant_id || null, roles: form.value.roles };
    if (editing.value) await accountApi.update(editing.value.id, payload);
    else await accountApi.create({ ...payload, username: form.value.username, password: form.value.password });
    ElMessage.success('已保存');
    dialog.value = false;
    load();
  } finally { saving.value = false; }
}
async function del(row) {
  try { await ElMessageBox.confirm(`确定删除账号「${row.name}」？`, '提示', { type: 'warning' }); } catch { return; }
  await accountApi.remove(row.id);
  ElMessage.success('已删除');
  load();
}
async function resetPwd(row) {
  let val;
  try {
    const { value } = await ElMessageBox.prompt(`为「${row.name}」设置新密码（至少 6 位）`, '重置密码', { inputType: 'password', inputPattern: /.{6,}/, inputErrorMessage: '至少 6 位' });
    val = value;
  } catch { return; }
  await accountApi.resetPassword(row.id, val);
  ElMessage.success('密码已重置');
}
</script>

<style scoped>
.account-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 8px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }
.acc-name { font-weight: 600; color: #1f2d3d; }
.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }
</style>
