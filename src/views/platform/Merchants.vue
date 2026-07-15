<template>
  <div class="merchants-page">
    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="商户总数" :value="stats.total" :sub="'累计入驻'" icon="Shop" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="待审核" :value="stats.pending" :sub="'等待处理'" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="在营商户" :value="stats.active" :sub="'状态正常'" icon="TrendCharts" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已暂停" :value="stats.suspended" :sub="'风控暂停'" icon="User" theme="pink" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <div class="toolbar">
        <el-input v-model="filters.keyword" placeholder="商户名称 / 编码" clearable :prefix-icon="Search" style="width:240px" @keyup.enter="reload" />
        <el-select v-model="filters.status" placeholder="状态" clearable style="width:140px">
          <el-option label="待审核" value="pending" />
          <el-option label="已通过" value="active" />
          <el-option label="已暂停" value="suspended" />
          <el-option label="已关闭" value="closed" />
        </el-select>
        <el-date-picker
          v-model="filters.dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="注册开始"
          end-placeholder="注册结束"
          value-format="YYYY-MM-DD"
          style="width:280px"
        />
        <el-button type="primary" :icon="Search" @click="reload">查询</el-button>
        <el-button :icon="Refresh" @click="resetFilters">重置</el-button>
        <div class="filler" />
        <el-button type="primary" :icon="Plus" @click="openCreate">新增商户</el-button>
      </div>

      <el-table :data="list" v-loading="loading" stripe class="mt-12">
        <el-table-column label="商户" min-width="220">
          <template #default="{ row }">
            <div class="cell-merchant">
              <el-avatar :size="40" shape="square" :src="row.logo" class="merchant-avatar">
                {{ (row.name || 'M').charAt(0) }}
              </el-avatar>
              <div>
                <div class="merchant-name">{{ row.name }}</div>
                <div class="merchant-code">编码：{{ row.code || '-' }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="联系人" min-width="140">
          <template #default="{ row }">
            <div>{{ row.contact_name || '-' }}</div>
            <div class="text-muted">{{ row.contact_phone || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="抽佣" width="90" align="right">
          <template #default="{ row }">{{ row.commission_rate || 0 }}%</template>
        </el-table-column>
        <el-table-column label="可提现" width="120" align="right">
          <template #default="{ row }">
            <span class="text-strong">¥ {{ Number(row.balance || 0).toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="商品数" width="90" align="right">
          <template #default="{ row }">{{ row.products_count || row.product_count || 0 }}</template>
        </el-table-column>
        <el-table-column label="订单数" width="90" align="right">
          <template #default="{ row }">{{ row.orders_count || row.order_count || 0 }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" effect="light" size="small">
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="注册时间" width="170">
          <template #default="{ row }">
            <span class="text-muted">{{ formatTime(row.created_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'pending'" link type="success" size="small" @click="audit(row, true)">通过</el-button>
            <el-button v-if="row.status === 'pending'" link type="danger" size="small" @click="audit(row, false)">驳回</el-button>
            <el-button v-if="row.status === 'active'" link type="warning" size="small" @click="suspend(row)">暂停</el-button>
            <el-button v-if="row.status === 'suspended'" link type="success" size="small" @click="resume(row)">恢复</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无商户" />
        </template>
      </el-table>

      <el-pagination
        v-model:current-page="page"
        :page-size="20"
        :total="total"
        layout="total, prev, pager, next, jumper"
        background
        @current-change="reload"
      />
    </el-card>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" :title="`商户详情 - ${current?.name || ''}`" size="40%">
      <div v-if="current" class="detail-body">
        <div class="detail-hd">
          <el-avatar :size="64" shape="square" :src="current.logo" class="merchant-avatar">
            {{ (current.name || 'M').charAt(0) }}
          </el-avatar>
          <div class="detail-hd-info">
            <div class="detail-hd-name">{{ current.name }}</div>
            <div class="text-muted">编码：{{ current.code || '-' }}</div>
            <el-tag :type="statusTagType(current.status)" effect="light" size="small" class="mt-12">
              {{ statusText(current.status) }}
            </el-tag>
          </div>
        </div>

        <el-descriptions :column="2" border class="mt-20">
          <el-descriptions-item label="联系人">{{ current.contact_name || '-' }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ current.contact_phone || '-' }}</el-descriptions-item>
          <el-descriptions-item label="抽佣比例">{{ current.commission_rate || 0 }}%</el-descriptions-item>
          <el-descriptions-item label="可提现">¥ {{ Number(current.balance || 0).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="商品数">{{ current.products_count || current.product_count || 0 }}</el-descriptions-item>
          <el-descriptions-item label="订单数">{{ current.orders_count || current.order_count || 0 }}</el-descriptions-item>
          <el-descriptions-item label="注册时间" :span="2">{{ formatTime(current.created_at) }}</el-descriptions-item>
          <el-descriptions-item label="备注" :span="2">{{ current.remark || current.audit_remark || '-' }}</el-descriptions-item>
        </el-descriptions>

        <div class="detail-actions mt-20">
          <el-button v-if="current.status === 'pending'" type="primary" @click="audit(current, true)">通过审核</el-button>
          <el-button v-if="current.status === 'pending'" type="danger" @click="audit(current, false)">驳回</el-button>
          <el-button v-if="current.status === 'active'" type="warning" @click="suspend(current)">暂停商户</el-button>
          <el-button v-if="current.status === 'suspended'" type="success" @click="resume(current)">恢复运营</el-button>
        </div>
      </div>
    </el-drawer>

    <!-- 新建商户 -->
    <el-dialog v-model="showCreate" title="新增商户" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="商户编码" prop="code"><el-input v-model="form.code" placeholder="如 M0001" /></el-form-item>
        <el-form-item label="商户名称" prop="name"><el-input v-model="form.name" placeholder="请输入商户名称" /></el-form-item>
        <el-form-item label="联系人" prop="contact_name"><el-input v-model="form.contact_name" /></el-form-item>
        <el-form-item label="联系电话" prop="contact_phone"><el-input v-model="form.contact_phone" /></el-form-item>
        <el-form-item label="抽佣比例">
          <el-input-number v-model="form.commission_rate" :min="0" :max="50" :precision="1" />
          <span class="text-muted" style="margin-left:8px">%</span>
        </el-form-item>
        <el-form-item label="管理员账号" prop="admin_username"><el-input v-model="form.admin_username" placeholder="商户登录账号" /></el-form-item>
        <el-form-item label="管理员密码" prop="admin_password">
          <el-input v-model="form.admin_password" type="password" show-password placeholder="至少 6 位" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreate = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="create">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import dayjs from 'dayjs';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Search, Refresh, Plus } from '@element-plus/icons-vue';
import { merchantApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const page = ref(1);
const total = ref(0);
const filters = reactive({ keyword: '', status: '', dateRange: [] });

const showCreate = ref(false);
const creating = ref(false);
const formRef = ref(null);
const form = ref({ code: '', name: '', contact_name: '', contact_phone: '', commission_rate: 5, admin_username: '', admin_password: '' });
const rules = {
  code: [{ required: true, message: '请填编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填名称', trigger: 'blur' }],
  contact_phone: [{ pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }],
  admin_username: [{ required: true, message: '请填管理员账号', trigger: 'blur' }],
  admin_password: [{ required: true, message: '请填密码', trigger: 'blur' }, { min: 6, message: '至少 6 位', trigger: 'blur' }],
};

const detailVisible = ref(false);
const current = ref(null);

const stats = computed(() => {
  return {
    total: total.value,
    pending: list.value.filter(x => x.status === 'pending').length,
    active: list.value.filter(x => x.status === 'active').length,
    suspended: list.value.filter(x => x.status === 'suspended').length,
  };
});

async function reload() {
  loading.value = true;
  try {
    const params = {
      page: page.value,
      per_page: 20,
      keyword: filters.keyword,
      status: filters.status,
    };
    if (filters.dateRange?.length === 2) {
      params.start_date = filters.dateRange[0];
      params.end_date = filters.dateRange[1];
    }
    const res = await merchantApi.list(params);
    list.value = res.data || res.list || [];
    total.value = res.total || 0;
  } catch {} finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.keyword = '';
  filters.status = '';
  filters.dateRange = [];
  page.value = 1;
  reload();
}

function openCreate() {
  form.value = { code: '', name: '', contact_name: '', contact_phone: '', commission_rate: 5, admin_username: '', admin_password: '' };
  showCreate.value = true;
}

function openDetail(row) {
  current.value = row;
  detailVisible.value = true;
}

async function audit(row, approve) {
  let remark = '';
  if (!approve) {
    const r = await ElMessageBox.prompt('请输入驳回原因', '驳回审核', { inputValidator: v => !!v?.trim(), inputErrorMessage: '原因不能为空' }).catch(() => null);
    if (!r) return;
    remark = r.value;
  }
  await merchantApi.audit(row.id, { approve, audit_remark: remark });
  ElMessage.success(approve ? '已通过' : '已驳回');
  detailVisible.value = false;
  reload();
}
async function suspend(row) {
  const r = await ElMessageBox.prompt('请输入暂停原因', '暂停商户', { inputValidator: v => !!v?.trim(), inputErrorMessage: '原因不能为空' }).catch(() => null);
  if (!r) return;
  await merchantApi.suspend(row.id, r.value);
  ElMessage.success('已暂停');
  detailVisible.value = false;
  reload();
}
async function resume(row) {
  // 后端如未实现 resume，调 update 改 status
  try {
    await merchantApi.update(row.id, { status: 'active' });
    ElMessage.success('已恢复');
    detailVisible.value = false;
    reload();
  } catch (e) { ElMessage.error(e.message || '操作失败'); }
}
async function create() {
  if (!formRef.value) return;
  try { await formRef.value.validate() } catch { return }
  creating.value = true;
  try {
    await merchantApi.create(form.value);
    ElMessage.success('创建成功');
    showCreate.value = false;
    reload();
  } finally { creating.value = false; }
}

function statusText(s) { return { pending: '待审核', active: '正常', suspended: '已暂停', closed: '已关闭' }[s] || s || '-'; }
function statusTagType(s) { return { pending: 'warning', active: 'success', suspended: 'info', closed: 'danger' }[s] || ''; }
function formatTime(t) { return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '-'; }

onMounted(reload);
</script>

<style scoped>
.merchants-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.filler { flex: 1; }
.cell-merchant { display: flex; gap: 10px; align-items: center; }
.merchant-avatar { background: linear-gradient(135deg, #409eff, #6366f1); color: #fff; font-weight: 600; }
.merchant-name { font-weight: 600; color: #1f2d3d; font-size: 14px; }
.merchant-code { font-size: 12px; color: #8492a6; margin-top: 2px; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { color: #1f2d3d; font-weight: 600; }
.mt-12 { margin-top: 12px; }
.mt-20 { margin-top: 20px; }

.detail-body { padding: 0; }
.detail-hd { display: flex; gap: 16px; align-items: flex-start; padding-bottom: 20px; border-bottom: 1px solid #ebeef5; }
.detail-hd-info { flex: 1; }
.detail-hd-name { font-size: 18px; font-weight: 600; color: #1f2d3d; }
.detail-actions { padding-top: 14px; border-top: 1px solid #ebeef5; }
</style>
