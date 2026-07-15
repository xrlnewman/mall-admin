<template>
  <div class="platform-dashboard">
    <!-- KPI 行 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard
          label="今日 GMV"
          :value="overview.today_gmv || 0"
          prefix="¥"
          :delta="overview.today_gmv_growth"
          delta-label="较昨日"
          icon="Money"
          theme="blue"
        />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard
          label="今日订单"
          :value="overview.today_order_count || 0"
          :delta="overview.today_order_growth"
          delta-label="较昨日"
          icon="ShoppingCart"
          theme="green"
        />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard
          label="新增用户"
          :value="overview.today_new_users || 0"
          :delta="overview.today_new_users_growth"
          delta-label="较昨日"
          icon="User"
          theme="orange"
        />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard
          label="在营商户"
          :value="overview.active_merchants || 0"
          :sub="`共 ${overview.total_merchants || 0} 家`"
          icon="Shop"
          theme="purple"
        />
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :span="16" :xs="24">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><TrendCharts /></el-icon>
                GMV 趋势
              </span>
              <el-radio-group v-model="trendRange" size="small" @change="loadTrend">
                <el-radio-button label="7">7天</el-radio-button>
                <el-radio-button label="30">30天</el-radio-button>
                <el-radio-button label="90">90天</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div ref="trendChartEl" class="chart-large" />
        </el-card>
      </el-col>

      <el-col :span="8" :xs="24">
        <el-card shadow="never">
          <template #header>
            <span class="card-title">
              <el-icon><DataLine /></el-icon>
              用户漏斗（近 7 天）
            </span>
          </template>
          <div ref="funnelChartEl" class="chart-medium" />
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :span="12" :xs="24">
        <el-card shadow="never">
          <template #header>
            <span class="card-title">
              <el-icon><Trophy /></el-icon>
              Top 商户 GMV
            </span>
          </template>
          <el-table :data="topMerchants" stripe size="default">
            <el-table-column type="index" width="60" label="排名" align="center">
              <template #default="{ $index }">
                <span class="rank-badge" :class="rankClass($index)">{{ $index + 1 }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="merchant_name" label="商户" />
            <el-table-column prop="order_count" label="订单数" width="100" align="right" />
            <el-table-column label="GMV" width="140" align="right">
              <template #default="{ row }">
                <span class="text-strong">¥{{ formatNum(row.gmv) }}</span>
              </template>
            </el-table-column>
            <template #empty>
              <el-empty description="暂无数据" :image-size="60" />
            </template>
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="12" :xs="24">
        <el-card shadow="never">
          <template #header>
            <span class="card-title">
              <el-icon><Goods /></el-icon>
              Top 销售商品
            </span>
          </template>
          <el-table :data="topProducts" stripe size="default">
            <el-table-column type="index" width="60" label="排名" align="center">
              <template #default="{ $index }">
                <span class="rank-badge" :class="rankClass($index)">{{ $index + 1 }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="product_name" label="商品" show-overflow-tooltip />
            <el-table-column prop="sold" label="销量" width="80" align="right" />
            <el-table-column label="销售额" width="120" align="right">
              <template #default="{ row }">
                <span class="text-strong">¥{{ formatNum(row.revenue) }}</span>
              </template>
            </el-table-column>
            <template #empty>
              <el-empty description="暂无数据" :image-size="60" />
            </template>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :span="24">
        <el-card shadow="never">
          <template #header>
            <span class="card-title">
              <el-icon><Bell /></el-icon>
              待处理事项
            </span>
          </template>
          <el-row :gutter="16">
            <el-col v-for="t in todos" :key="t.label" :span="8" :xs="12">
              <div class="todo-item" :class="{ urgent: t.urgent }" @click="t.link && $router.push(t.link)">
                <div class="todo-value">{{ t.value }}</div>
                <div class="todo-label">{{ t.label }}</div>
              </div>
            </el-col>
          </el-row>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
import {
  TrendCharts, DataLine, Trophy, Goods, Bell,
} from '@element-plus/icons-vue';
import * as echarts from 'echarts/core';
import {
  GridComponent, TooltipComponent, LegendComponent, TitleComponent, DataZoomComponent,
} from 'echarts/components';
import { LineChart, FunnelChart, BarChart, PieChart } from 'echarts/charts';
import { CanvasRenderer } from 'echarts/renderers';
import { dashboardApi } from '@/api';
import { pickList } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

echarts.use([
  GridComponent, TooltipComponent, LegendComponent, TitleComponent, DataZoomComponent,
  LineChart, FunnelChart, BarChart, PieChart, CanvasRenderer,
]);

const overview = ref({});
const trendRange = ref('30');
const topMerchants = ref([]);
const topProducts = ref([]);
const trendChartEl = ref();
const funnelChartEl = ref();
let trendChart, funnelChart, refreshTimer;

const todos = computed(() => [
  { label: '待审退款', value: overview.value.pending_refunds || 0, link: '', urgent: overview.value.pending_refunds > 10 },
  { label: '待审提现', value: overview.value.pending_withdrawals || 0, link: '/admin/withdrawals', urgent: overview.value.pending_withdrawals > 10 },
  { label: '争议工单', value: overview.value.pending_disputes || 0, link: '', urgent: overview.value.pending_disputes > 0 },
]);

function rankClass(idx) {
  if (idx === 0) return 'rank-1';
  if (idx === 1) return 'rank-2';
  if (idx === 2) return 'rank-3';
  return '';
}

async function loadOverview() {
  overview.value = (await dashboardApi.overview()) || {};
}

async function loadTrend() {
  const data = pickList(await dashboardApi.gmvTrend({ days: trendRange.value }));
  trendChart.setOption({
    color: ['#409eff', '#67c23a'],
    tooltip: { trigger: 'axis' },
    grid: { top: 30, right: 50, bottom: 40, left: 60 },
    xAxis: { type: 'category', data: data.map(x => x.date), axisLine: { lineStyle: { color: '#dcdfe6' } } },
    yAxis: [
      { type: 'value', name: 'GMV', position: 'left', axisLabel: { formatter: v => '¥' + v }, splitLine: { lineStyle: { color: '#f0f2f5' } } },
      { type: 'value', name: '订单', position: 'right' },
    ],
    legend: { data: ['GMV', '订单数'], top: 0 },
    series: [
      {
        name: 'GMV', type: 'line', smooth: true,
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(64,158,255,0.25)' },
            { offset: 1, color: 'rgba(64,158,255,0.02)' },
          ]),
        },
        data: data.map(x => +x.gmv),
        itemStyle: { color: '#409eff' },
      },
      {
        name: '订单数', type: 'bar', yAxisIndex: 1,
        data: data.map(x => +x.orders),
        itemStyle: { color: '#67c23a', borderRadius: [4, 4, 0, 0] },
      },
    ],
    dataZoom: [{ type: 'inside' }],
  });
}

async function loadFunnel() {
  const d = (await dashboardApi.userFunnel()) || {};
  funnelChart.setOption({
    color: ['#409eff', '#11cdef', '#67c23a', '#e6a23c', '#f56c6c'],
    tooltip: { trigger: 'item', formatter: '{b}: {c}人' },
    series: [{
      type: 'funnel',
      left: '10%', width: '80%',
      label: { show: true, position: 'inside', color: '#fff', fontWeight: 600 },
      data: [
        { value: d.visitors, name: '浏览' },
        { value: d.cart_added, name: '加购' },
        { value: d.ordered, name: '下单' },
        { value: d.paid, name: '支付' },
      ],
    }],
  });
}

async function loadTopMerchants() {
  topMerchants.value = pickList(await dashboardApi.topMerchants());
}

async function loadTopProducts() {
  topProducts.value = pickList(await dashboardApi.topProducts());
}

async function loadAll() {
  await loadOverview();
  await Promise.all([loadTrend(), loadFunnel(), loadTopMerchants(), loadTopProducts()]);
}

function formatNum(n) {
  if (n == null) return '0';
  if (n >= 100000000) return (n / 100000000).toFixed(2) + '亿';
  if (n >= 10000) return (n / 10000).toFixed(2) + '万';
  return Number(n).toLocaleString();
}

onMounted(async () => {
  await nextTick();
  trendChart = echarts.init(trendChartEl.value);
  funnelChart = echarts.init(funnelChartEl.value);
  await loadAll();
  window.addEventListener('resize', resize);
  refreshTimer = setInterval(loadOverview, 30000);
});

function resize() {
  trendChart?.resize();
  funnelChart?.resize();
}

onUnmounted(() => {
  window.removeEventListener('resize', resize);
  clearInterval(refreshTimer);
  trendChart?.dispose();
  funnelChart?.dispose();
});
</script>

<style scoped>
.platform-dashboard { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.chart-row { margin-bottom: 0; }
.chart-row .el-col { margin-bottom: 16px; }

.card-header { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.chart-large { height: 320px; }
.chart-medium { height: 320px; }

.text-strong { font-weight: 600; color: #1f2d3d; }

.rank-badge {
  display: inline-block;
  width: 22px; height: 22px;
  line-height: 22px;
  border-radius: 50%;
  background: #f0f2f5;
  color: #8492a6;
  font-weight: 700;
  font-size: 12px;
  text-align: center;
}
.rank-badge.rank-1 { background: linear-gradient(135deg, #ffba00, #ff8a00); color: #fff; box-shadow: 0 2px 6px rgba(255,138,0,0.3); }
.rank-badge.rank-2 { background: linear-gradient(135deg, #c4c4c4, #9b9b9b); color: #fff; }
.rank-badge.rank-3 { background: linear-gradient(135deg, #cd7f32, #b87333); color: #fff; }

.todo-item {
  background: linear-gradient(135deg, #f0f9ff, #ffffff);
  border: 1px solid #d9ecff;
  border-radius: 10px;
  padding: 20px 16px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 12px;
}
.todo-item:hover {
  border-color: #409eff;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.15);
}
.todo-item.urgent {
  background: linear-gradient(135deg, #fef0f0, #ffffff);
  border-color: #fde2e2;
}
.todo-item.urgent:hover { border-color: #f56c6c; box-shadow: 0 4px 12px rgba(245, 108, 108, 0.15); }
.todo-item.urgent .todo-value { color: #f56c6c; }
.todo-value { font-size: 28px; font-weight: 700; color: #409eff; line-height: 1.2; }
.todo-label { color: #4c5563; font-size: 13px; margin-top: 6px; }
</style>
