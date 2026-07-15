<template>
  <div class="customers-page">
    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="客户总数" :value="list.length" sub="累计客户" icon="User" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="应收总额" :value="totalReceivable" prefix="¥" sub="未结账款" icon="Money" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="VIP 客户" :value="vipCount" sub="重点客户" icon="Trophy" theme="purple" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="有往来" :value="activeCount" sub="有应收账款" icon="TrendCharts" theme="green" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><User /></el-icon>
            客户管理
          </span>
          <div class="hd-actions">
            <el-input
              v-model="keyword"
              placeholder="搜索 编码 / 名称 / 联系人"
              clearable
              :prefix-icon="Search"
              style="width: 240px"
            />
            <el-button type="primary" :icon="Plus" @click="add">新增客户</el-button>
          </div>
        </div>
      </template>

      <el-table :data="filteredList" stripe v-loading="loading">
        <el-table-column prop="code" label="编码" width="120" />
        <el-table-column label="客户名称" min-width="200">
          <template #default="{ row }">
            <div class="cell-customer">
              <div class="customer-avatar" :class="levelClass(row.level)">
                {{ (row.name || 'C').charAt(0) }}
              </div>
              <div>
                <div class="customer-name">{{ row.name }}</div>
                <div class="text-muted" v-if="row.address">{{ row.address }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="联系人" width="140">
          <template #default="{ row }">
            <div>{{ row.contact_name || '-' }}</div>
            <div class="text-muted">{{ row.phone || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="等级" width="100">
          <template #default="{ row }">
            <el-tag :type="levelTagType(row.level)" effect="light" size="small">
              {{ row.level || '普通' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="应收金额" width="160" align="right">
          <template #default="{ row }">
            <span :class="Number(row.current_balance || 0) > 0 ? 'text-warn' : 'text-strong'">
              ¥ {{ Number(row.current_balance || 0).toFixed(2) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="edit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无客户" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" :title="editing ? '编辑客户' : '新增客户'" width="540px" :close-on-click-modal="false">
      <el-form :model="form" label-width="90px">
        <el-form-item label="客户编码"><el-input v-model="form.code" placeholder="如 C001" :disabled="!!editing" /></el-form-item>
        <el-form-item label="客户名称"><el-input v-model="form.name" placeholder="请输入客户名称" /></el-form-item>
        <el-form-item label="联系人"><el-input v-model="form.contact_name" /></el-form-item>
        <el-form-item label="联系电话"><el-input v-model="form.phone" /></el-form-item>
        <el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item>
        <el-form-item label="客户等级">
          <el-select v-model="form.level" placeholder="选择等级" clearable style="width: 100%">
            <el-option v-for="l in ['普通', '银卡', '金卡', 'VIP']" :key="l" :label="l" :value="l" />
          </el-select>
        </el-form-item>
        <el-form-item label="授信额度"><el-input-number v-model="form.credit_limit" :min="0" :precision="2" controls-position="right" style="width: 100%" /></el-form-item>
        <el-form-item label="地址"><el-input v-model="form.address" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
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
import { Search, User, Plus } from '@element-plus/icons-vue';
import { customerApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const keyword = ref('');
const dialog = ref(false);
const saving = ref(false);
const editing = ref(null);
const emptyForm = () => ({ code: '', name: '', contact_name: '', phone: '', email: '', level: '普通', credit_limit: 0, address: '', remark: '' });
const form = ref(emptyForm());

const filteredList = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  if (!k) return list.value;
  return list.value.filter(r =>
    (r.code || '').toLowerCase().includes(k) ||
    (r.name || '').toLowerCase().includes(k) ||
    (r.contact_name || '').toLowerCase().includes(k)
  );
});
const totalReceivable = computed(() => list.value.reduce((s, r) => s + Number(r.current_balance || 0), 0).toFixed(2));
const vipCount = computed(() => list.value.filter(r => /VIP|vip|金|钻|铂/.test(r.level || '')).length);
const activeCount = computed(() => list.value.filter(r => Number(r.current_balance || 0) !== 0).length);

function levelTagType(l) {
  if (!l) return 'info';
  if (/VIP|vip|钻|铂/.test(l)) return 'danger';
  if (/金/.test(l)) return 'warning';
  if (/银/.test(l)) return 'success';
  return '';
}
function levelClass(l) {
  if (!l) return 'lvl-default';
  if (/VIP|vip|钻|铂/.test(l)) return 'lvl-vip';
  if (/金/.test(l)) return 'lvl-gold';
  return 'lvl-default';
}

async function load() {
  loading.value = true;
  try {
    list.value = (await customerApi.list()).data || [];
  } finally { loading.value = false; }
}
onMounted(load);

function add() {
  editing.value = null;
  form.value = emptyForm();
  dialog.value = true;
}
function edit(row) {
  editing.value = row;
  form.value = { ...emptyForm(), ...row };
  dialog.value = true;
}
async function save() {
  if (!form.value.code || !form.value.name) return ElMessage.warning('编码和名称必填');
  saving.value = true;
  try {
    if (editing.value) await customerApi.update(editing.value.id, form.value);
    else await customerApi.create(form.value);
    ElMessage.success('已保存');
    dialog.value = false;
    load();
  } finally { saving.value = false; }
}
async function del(row) {
  try { await ElMessageBox.confirm(`确定删除客户「${row.name}」？`, '提示', { type: 'warning' }); } catch { return; }
  await customerApi.remove(row.id);
  ElMessage.success('已删除');
  load();
}
</script>

<style scoped>
.customers-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 8px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cell-customer { display: flex; gap: 10px; align-items: center; }
.customer-avatar {
  width: 38px; height: 38px;
  border-radius: 8px;
  color: #fff;
  font-weight: 600;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
}
.customer-avatar.lvl-default { background: linear-gradient(135deg, #409eff, #60a5fa); }
.customer-avatar.lvl-gold { background: linear-gradient(135deg, #e6a23c, #f8b96d); }
.customer-avatar.lvl-vip { background: linear-gradient(135deg, #f56c6c, #ff9595); }

.customer-name { font-weight: 600; color: #1f2d3d; font-size: 14px; }
.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }
.text-strong { font-weight: 600; color: #1f2d3d; }
.text-warn { color: #e6a23c; font-weight: 600; }
</style>
