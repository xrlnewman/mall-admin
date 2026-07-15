<template>
  <div class="withdraw-page">
    <!-- 统计卡 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="待审核" :value="stats.pending" sub="等待处理" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已通过" :value="stats.approved" sub="待打款" icon="CircleCheck" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已打款" :value="stats.paid" sub="转账成功" icon="Money" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已驳回" :value="stats.rejected" sub="审核未通过" icon="Wallet" theme="pink" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <span class="card-title">提现审核</span>
      </template>
      <el-tabs v-model="tab" @tab-change="load">
        <el-tab-pane label="全部" name="all" />
        <el-tab-pane label="待审核" name="pending" />
        <el-tab-pane label="已通过" name="approved" />
        <el-tab-pane label="已打款" name="paid" />
        <el-tab-pane label="已驳回" name="rejected" />
      </el-tabs>

      <el-table :data="filteredList" v-loading="loading" stripe>
        <el-table-column prop="withdraw_no" label="提现单号" min-width="170" show-overflow-tooltip />
        <el-table-column label="商户" min-width="140">
          <template #default="{ row }">
            <div class="cell-merchant">
              <el-avatar :size="32" shape="square" class="merchant-avatar">
                {{ (row.merchant?.name || 'M').charAt(0) }}
              </el-avatar>
              <span>{{ row.merchant?.name || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="申请金额" width="120" align="right">
          <template #default="{ row }">¥ {{ Number(row.amount || 0).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="手续费" width="100" align="right">
          <template #default="{ row }">¥ {{ Number(row.fee || 0).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="实际到账" width="120" align="right">
          <template #default="{ row }"><span class="text-strong">¥ {{ Number(row.actual_amount || 0).toFixed(2) }}</span></template>
        </el-table-column>
        <el-table-column label="收款账户" min-width="240">
          <template #default="{ row }">
            <div class="text-strong">{{ row.bank_name || '-' }}</div>
            <div class="text-muted">{{ row.bank_account || '-' }} / {{ row.bank_holder || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="170">
          <template #default="{ row }"><span class="text-muted">{{ formatTime(row.created_at) }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'pending'" link type="primary" size="small" @click="approve(row, true)">通过</el-button>
            <el-button v-if="row.status === 'pending'" link type="danger" size="small" @click="approve(row, false)">驳回</el-button>
            <el-button v-if="row.status === 'approved'" link type="success" size="small" @click="pay(row)">标记打款</el-button>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无数据" /></template>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import dayjs from 'dayjs';
import { ElMessage, ElMessageBox } from 'element-plus';
import { settlementApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const tab = ref('all');
const list = ref([]);
const loading = ref(false);

const filteredList = computed(() => {
  if (tab.value === 'all') return list.value;
  return list.value.filter(r => r.status === tab.value);
});

const stats = computed(() => ({
  pending: list.value.filter(r => r.status === 'pending').length,
  approved: list.value.filter(r => r.status === 'approved').length,
  paid: list.value.filter(r => r.status === 'paid').length,
  rejected: list.value.filter(r => r.status === 'rejected').length,
}));

async function load() {
  loading.value = true;
  try {
    const r = await settlementApi.withdrawals();
    list.value = r.data || r.list || [];
  } finally { loading.value = false; }
}

async function approve(row, ok) {
  let reason = '';
  if (!ok) {
    const r = await ElMessageBox.prompt('请输入驳回原因', '驳回', { inputValidator: v => !!v?.trim(), inputErrorMessage: '原因不能为空' }).catch(() => null);
    if (!r) return; reason = r.value;
  }
  await settlementApi.approveWithdrawal(row.id, { approve: ok, reject_reason: reason });
  ElMessage.success('已处理'); load();
}

async function pay(row) {
  try {
    await ElMessageBox.confirm(
      `确认向 ${row.merchant?.name || '商户'} 转账 ¥${row.actual_amount}？账号：${row.bank_account}`,
      '打款确认',
      { type: 'warning', confirmButtonText: '确认已打款', cancelButtonText: '取消' }
    );
  } catch { return }
  const { value: txn } = await ElMessageBox.prompt('请输入转账流水号', '记账', {
    inputValidator: v => !!v?.trim(), inputErrorMessage: '流水号不能为空',
  }).catch(() => ({}));
  if (!txn) return;
  await settlementApi.payWithdrawal(row.id, { transaction_no: txn });
  ElMessage.success('已打款'); load();
}

function statusText(s) { return { pending: '待审核', approved: '已通过', paid: '已打款', rejected: '已驳回' }[s] || s || '-'; }
function statusType(s) { return { pending: 'warning', approved: 'primary', paid: 'success', rejected: 'danger' }[s] || ''; }
function formatTime(t) { return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '-'; }

onMounted(load);
</script>

<style scoped>
.withdraw-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.card-title { font-weight: 600; color: #1f2d3d; }
.cell-merchant { display: flex; align-items: center; gap: 8px; }
.merchant-avatar { background: linear-gradient(135deg, #409eff, #6366f1); color: #fff; font-weight: 600; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { color: #1f2d3d; font-weight: 600; }
</style>
