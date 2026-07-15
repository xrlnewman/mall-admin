<template>
  <div class="settle-page">
    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="24" :sm="8">
        <StatCard label="待结算金额" :value="stats.pending" prefix="¥" sub="本期待结算" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="24" :sm="8">
        <StatCard label="已结算金额" :value="stats.paid" prefix="¥" sub="累计已结算" icon="Money" theme="green" />
      </el-col>
      <el-col :xs="24" :sm="8">
        <StatCard label="本月结算总额" :value="stats.month" prefix="¥" sub="按结算日统计" icon="TrendCharts" theme="blue" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="card-title">结算单列表</span>
          <el-button type="primary" :icon="Operation" @click="showRun = true">跑结算</el-button>
        </div>
      </template>

      <el-table :data="list" v-loading="loading" stripe>
        <el-table-column prop="settlement_no" label="结算单号" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户" min-width="160">
          <template #default="{ row }">
            <div class="cell-merchant">
              <el-avatar :size="32" shape="square" class="merchant-avatar">
                {{ (row.merchant?.name || 'M').charAt(0) }}
              </el-avatar>
              <span>{{ row.merchant?.name || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="结算周期" width="220">
          <template #default="{ row }">
            <div>{{ row.period_start }} <span class="text-muted">→</span> {{ row.period_end }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="order_count" label="订单数" width="90" align="right" />
        <el-table-column label="销售额" width="120" align="right">
          <template #default="{ row }">¥ {{ Number(row.total_sales || 0).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="抽佣" width="110" align="right">
          <template #default="{ row }">¥ {{ Number(row.total_commission || 0).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="应付商户" width="130" align="right">
          <template #default="{ row }"><span class="text-strong">¥ {{ Number(row.payable_amount || 0).toFixed(2) }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }"><span class="text-muted">{{ formatTime(row.created_at) }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'pending'" link type="primary" size="small" @click="confirm(row)">确认结算</el-button>
            <el-button link type="info" size="small">查看明细</el-button>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无结算单" /></template>
      </el-table>
    </el-card>

    <el-dialog v-model="showRun" title="跑结算" width="480px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="商户 ID">
          <el-input-number v-model="form.merchant_id" :min="1" placeholder="留空则全部" style="width:100%" />
        </el-form-item>
        <el-form-item label="开始日期">
          <el-date-picker v-model="form.period_start" type="date" value-format="YYYY-MM-DD" style="width:100%" />
        </el-form-item>
        <el-form-item label="结束日期">
          <el-date-picker v-model="form.period_end" type="date" value-format="YYYY-MM-DD" style="width:100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showRun = false">取消</el-button>
        <el-button type="primary" :loading="running" @click="run">执行结算</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import dayjs from 'dayjs';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Operation } from '@element-plus/icons-vue';
import { settlementApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const showRun = ref(false);
const running = ref(false);
const form = ref({ merchant_id: null, period_start: '', period_end: '' });

const stats = computed(() => {
  const sum = (rows) => rows.reduce((s, r) => s + Number(r.payable_amount || 0), 0);
  const monthRows = list.value.filter(r => dayjs(r.created_at).isSame(dayjs(), 'month'));
  return {
    pending: sum(list.value.filter(r => r.status === 'pending')).toFixed(2),
    paid: sum(list.value.filter(r => r.status === 'paid' || r.status === 'confirmed')).toFixed(2),
    month: sum(monthRows).toFixed(2),
  };
});

async function load() {
  loading.value = true;
  try {
    const r = await settlementApi.list();
    list.value = r.data || r.list || [];
  } finally { loading.value = false; }
}

async function run() {
  if (!form.value.period_start || !form.value.period_end) {
    ElMessage.warning('请选择结算周期');
    return;
  }
  running.value = true;
  try {
    await settlementApi.run(form.value);
    ElMessage.success('已生成结算单');
    showRun.value = false;
    load();
  } finally { running.value = false; }
}

async function confirm(row) {
  await ElMessageBox.confirm(`确认结算单 ${row.settlement_no}？确认后将进入打款流程`, '提示', { type: 'warning' });
  await settlementApi.confirm(row.id);
  ElMessage.success('已确认');
  load();
}

function statusText(s) { return { pending: '待确认', confirmed: '已确认', paid: '已打款', cancelled: '已取消' }[s] || s || '-'; }
function statusType(s) { return { pending: 'warning', confirmed: 'primary', paid: 'success', cancelled: 'info' }[s] || ''; }
function formatTime(t) { return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '-'; }

onMounted(load);
</script>

<style scoped>
.settle-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.card-header { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; }
.cell-merchant { display: flex; align-items: center; gap: 8px; }
.merchant-avatar { background: linear-gradient(135deg, #409eff, #6366f1); color: #fff; font-weight: 600; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { color: #1f2d3d; font-weight: 600; }
</style>
