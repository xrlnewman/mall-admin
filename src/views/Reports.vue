<template>
  <div class="reports-page">
    <!-- 顶部：标题 + 筛选 -->
    <el-card shadow="never" class="filter-card">
      <div class="filter-bar">
        <span class="page-title">{{ user.isPlatform ? '平台经营报表' : '商户经营报表' }}</span>
        <div class="filler" />
        <el-radio-group v-if="!user.isPlatform" v-model="activeReport" @change="onReportChange">
          <el-radio-button value="sales">销售报表</el-radio-button>
          <el-radio-button value="stock">库存报表</el-radio-button>
          <el-radio-button value="profit">利润报表</el-radio-button>
        </el-radio-group>
        <el-date-picker
          v-if="activeReport !== 'stock'"
          v-model="dateRange"
          type="daterange"
          unlink-panels
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :shortcuts="shortcuts"
          :clearable="false"
          style="width: 260px"
        />
        <el-button type="primary" :icon="Search" :loading="loading" @click="loadReport">查询</el-button>
        <el-button :icon="Download" :disabled="!tableRows.length" @click="exportExcel">导出</el-button>
      </div>
    </el-card>

    <!-- 汇总卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col v-for="(c, i) in summaryCards" :key="i" :xs="12" :sm="6">
        <StatCard
          :label="c.label"
          :value="c.value"
          :prefix="c.prefix || ''"
          :suffix="c.suffix || ''"
          :icon="c.icon"
          :theme="c.theme"
        />
      </el-col>
    </el-row>

    <!-- 趋势图（销售 / 利润） -->
    <el-card v-if="activeReport !== 'stock'" shadow="never" class="chart-card">
      <template #header>
        <span class="card-title">
          <el-icon><TrendCharts /></el-icon>
          {{ activeReport === 'profit' ? '利润趋势（按月）' : '销售趋势（按日）' }}
        </span>
      </template>
      <div v-loading="loading" class="chart-wrap">
        <div v-show="trendRows.length" ref="chartEl" class="chart" style="height: 340px" />
        <el-empty v-if="!loading && !trendRows.length" description="该时间段暂无数据" :image-size="90" />
      </div>
    </el-card>

    <!-- 明细表 -->
    <el-card shadow="never" class="table-card">
      <template #header>
        <span class="card-title">
          <el-icon><List /></el-icon>
          {{ tableTitle }}
        </span>
      </template>

      <!-- 销售：商品排行 -->
      <el-table v-if="activeReport === 'sales'" :data="productRows" v-loading="loading" stripe border max-height="520">
        <el-table-column type="index" label="#" width="60" align="center" />
        <el-table-column prop="product_name" label="商品" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ row.product_name || '商品#' + (row.product_id ?? '-') }}</template>
        </el-table-column>
        <el-table-column label="销量" width="120" align="right">
          <template #default="{ row }">{{ Number(row.total_qty || 0).toLocaleString() }}</template>
        </el-table-column>
        <el-table-column label="销售额" width="150" align="right">
          <template #default="{ row }"><span class="num">¥ {{ money(row.total_sales) }}</span></template>
        </el-table-column>
        <el-table-column label="成本" width="150" align="right">
          <template #default="{ row }">¥ {{ money(row.total_cost) }}</template>
        </el-table-column>
        <el-table-column label="毛利" width="150" align="right">
          <template #default="{ row }">
            <span :class="profitClass(grossProfit(row))">¥ {{ money(grossProfit(row)) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="毛利率" width="110" align="right">
          <template #default="{ row }">{{ marginPct(row) }}</template>
        </el-table-column>
        <template #empty><el-empty description="该时间段暂无销售明细" :image-size="80" /></template>
      </el-table>

      <!-- 库存：库存价值 -->
      <el-table v-else-if="activeReport === 'stock'" :data="stockRows" v-loading="loading" stripe border max-height="520">
        <el-table-column type="index" label="#" width="60" align="center" />
        <el-table-column label="商品" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="prod-cell">
              <span class="prod-name">{{ row.product?.name || '商品#' + (row.product_id ?? '-') }}</span>
              <span class="prod-code" v-if="row.product?.code">{{ row.product.code }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="结存数量" width="130" align="right">
          <template #default="{ row }">
            <span :class="{ 'text-warn': isLow(row) }">
              {{ Number(row.total_qty || 0).toLocaleString() }}{{ row.product?.unit || '' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="平均成本" width="130" align="right">
          <template #default="{ row }">¥ {{ money(row.avg_cost) }}</template>
        </el-table-column>
        <el-table-column label="库存价值" width="160" align="right">
          <template #default="{ row }"><span class="num">¥ {{ money(row.total_value) }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="isLow(row) ? 'warning' : 'success'" effect="light" size="small">
              {{ isLow(row) ? '低于安全库存' : '正常' }}
            </el-tag>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无库存数据" :image-size="80" /></template>
      </el-table>

      <!-- 利润：按月 -->
      <el-table v-else :data="trendRows" v-loading="loading" stripe border max-height="520">
        <el-table-column prop="ym" label="月份" min-width="120" />
        <el-table-column label="营收" width="170" align="right">
          <template #default="{ row }"><span class="num">¥ {{ money(row.revenue) }}</span></template>
        </el-table-column>
        <el-table-column label="成本" width="170" align="right">
          <template #default="{ row }">¥ {{ money(row.cost) }}</template>
        </el-table-column>
        <el-table-column label="利润" width="170" align="right">
          <template #default="{ row }">
            <span :class="profitClass(row.profit)">¥ {{ money(row.profit) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="利润率" width="110" align="right">
          <template #default="{ row }">{{ profitMarginPct(row) }}</template>
        </el-table-column>
        <template #empty>
          <el-empty :description="profitUnavailable ? '利润报表接口尚未上线，敬请期待' : '该时间段暂无利润数据'" :image-size="80" />
        </template>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import dayjs from 'dayjs';
import * as echarts from 'echarts/core';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { LineChart, BarChart } from 'echarts/charts';
import { CanvasRenderer } from 'echarts/renderers';
import * as XLSX from 'xlsx';
import { ElMessage } from 'element-plus';
import { Search, Download, TrendCharts, List } from '@element-plus/icons-vue';
import { useUserStore } from '@/stores/user';
import { reportApi } from '@/api';
import { pickList } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

echarts.use([GridComponent, TooltipComponent, LegendComponent, LineChart, BarChart, CanvasRenderer]);

const user = useUserStore();
const loading = ref(false);
const activeReport = ref('sales'); // sales | stock | profit（平台端固定 sales）
const profitUnavailable = ref(false);

const dateRange = ref([dayjs().subtract(29, 'day').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')]);
const shortcuts = [
  { text: '近 7 天', value: () => [dayjs().subtract(6, 'day').toDate(), new Date()] },
  { text: '近 30 天', value: () => [dayjs().subtract(29, 'day').toDate(), new Date()] },
  { text: '本月', value: () => [dayjs().startOf('month').toDate(), new Date()] },
  { text: '近 90 天', value: () => [dayjs().subtract(89, 'day').toDate(), new Date()] },
];

// 数据源
const trendRows = ref([]);   // 销售按日 [{order_date,total,order_count,profit}] / 利润按月 [{ym,revenue,cost,profit}]
const productRows = ref([]);  // 销售商品排行
const stockRows = ref([]);    // 库存价值

const chartEl = ref(null);
let chart = null;

// ===== 工具 =====
function money(v) { return Number(v || 0).toFixed(2); }
function grossProfit(row) { return Number(row.total_sales || 0) - Number(row.total_cost || 0); }
function profitClass(v) { return Number(v) < 0 ? 'text-down' : 'text-up'; }
function marginPct(row) {
  const s = Number(row.total_sales || 0);
  if (!s) return '-';
  return (grossProfit(row) / s * 100).toFixed(1) + '%';
}
function profitMarginPct(row) {
  const r = Number(row.revenue || 0);
  if (!r) return '-';
  return (Number(row.profit || 0) / r * 100).toFixed(1) + '%';
}
function isLow(row) {
  const safety = Number(row.product?.safety_stock || 0);
  return safety > 0 && Number(row.total_qty || 0) < safety;
}

// 当前用于「导出」的表格行
const tableRows = computed(() => {
  if (activeReport.value === 'sales') return productRows.value;
  if (activeReport.value === 'stock') return stockRows.value;
  return trendRows.value;
});

const tableTitle = computed(() => ({
  sales: '商品销售排行',
  stock: '库存价值明细',
  profit: '月度利润明细',
}[activeReport.value]));

// 汇总卡
const summaryCards = computed(() => {
  if (activeReport.value === 'sales') {
    const totalSales = productRows.value.reduce((s, r) => s + Number(r.total_sales || 0), 0);
    const totalCost = productRows.value.reduce((s, r) => s + Number(r.total_cost || 0), 0);
    const totalQty = productRows.value.reduce((s, r) => s + Number(r.total_qty || 0), 0);
    const orderCount = trendRows.value.reduce((s, r) => s + Number(r.order_count || 0), 0);
    return [
      { label: '销售总额', value: totalSales.toFixed(2), prefix: '¥', icon: 'Money', theme: 'blue' },
      { label: '毛利', value: (totalSales - totalCost).toFixed(2), prefix: '¥', icon: 'Wallet', theme: 'green' },
      { label: '销售件数', value: totalQty, suffix: ' 件', icon: 'Goods', theme: 'purple' },
      { label: '订单数', value: orderCount, suffix: ' 单', icon: 'Tickets', theme: 'orange' },
    ];
  }
  if (activeReport.value === 'stock') {
    const totalValue = stockRows.value.reduce((s, r) => s + Number(r.total_value || 0), 0);
    const totalQty = stockRows.value.reduce((s, r) => s + Number(r.total_qty || 0), 0);
    const lowCount = stockRows.value.filter(isLow).length;
    return [
      { label: '库存总价值', value: totalValue.toFixed(2), prefix: '¥', icon: 'Money', theme: 'blue' },
      { label: 'SKU 数', value: stockRows.value.length, suffix: ' 项', icon: 'Goods', theme: 'green' },
      { label: '结存总量', value: totalQty, suffix: ' 件', icon: 'Box', theme: 'purple' },
      { label: '低库存预警', value: lowCount, suffix: ' 项', icon: 'Bell', theme: 'orange' },
    ];
  }
  // profit
  const revenue = trendRows.value.reduce((s, r) => s + Number(r.revenue || 0), 0);
  const cost = trendRows.value.reduce((s, r) => s + Number(r.cost || 0), 0);
  const profit = trendRows.value.reduce((s, r) => s + Number(r.profit || 0), 0);
  return [
    { label: '营收合计', value: revenue.toFixed(2), prefix: '¥', icon: 'Money', theme: 'blue' },
    { label: '成本合计', value: cost.toFixed(2), prefix: '¥', icon: 'CreditCard', theme: 'orange' },
    { label: '利润合计', value: profit.toFixed(2), prefix: '¥', icon: 'Wallet', theme: 'green' },
    { label: '利润率', value: revenue ? (profit / revenue * 100).toFixed(1) : '0', suffix: ' %', icon: 'TrendCharts', theme: 'purple' },
  ];
});

// ===== 加载 =====
function onReportChange() {
  loadReport();
}

async function loadReport() {
  loading.value = true;
  profitUnavailable.value = false;
  try {
    if (activeReport.value === 'stock') {
      await loadStock();
    } else if (activeReport.value === 'profit') {
      await loadProfit();
    } else {
      await loadSales();
    }
  } finally {
    loading.value = false;
    await nextTick();
    renderChart();
  }
}

function dateParams() {
  return { start_date: dateRange.value?.[0], end_date: dateRange.value?.[1] };
}

async function loadSales() {
  const api = user.isPlatform ? reportApi.adminSales : reportApi.merchantSales;
  // 趋势按日 + 商品排行，两次请求
  const [byDate, byProduct] = await Promise.all([
    api({ ...dateParams(), group_by: 'date' }).catch(() => []),
    api({ ...dateParams(), group_by: 'product' }).catch(() => []),
  ]);
  trendRows.value = pickList(byDate);
  productRows.value = pickList(byProduct);
}

async function loadStock() {
  const r = await reportApi.merchantStock({ per_page: 200 }).catch(() => []);
  stockRows.value = pickList(r);
  trendRows.value = [];
}

async function loadProfit() {
  try {
    const r = await reportApi.merchantProfit(dateParams());
    trendRows.value = pickList(r);
  } catch {
    // 接口尚未上线（404）等情况，静默降级为空态提示
    trendRows.value = [];
    profitUnavailable.value = true;
  }
}

// ===== 图表 =====
function renderChart() {
  if (activeReport.value === 'stock') return;
  if (!chartEl.value || !trendRows.value.length) return;
  if (!chart) chart = echarts.init(chartEl.value);
  chart.setOption(activeReport.value === 'profit' ? profitOption() : salesOption(), true);
}

function salesOption() {
  const dates = trendRows.value.map(r => r.order_date);
  const totals = trendRows.value.map(r => +Number(r.total || 0).toFixed(2));
  const orders = trendRows.value.map(r => Number(r.order_count || 0));
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['销售额', '订单数'], right: 10, top: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 8 },
    grid: { top: 42, right: 52, bottom: 30, left: 64 },
    xAxis: { type: 'category', data: dates, axisLabel: { color: '#8492a6' }, axisLine: { lineStyle: { color: '#dcdfe6' } } },
    yAxis: [
      { type: 'value', name: '销售额', splitLine: { lineStyle: { color: '#f0f2f5' } }, axisLabel: { color: '#8492a6', formatter: v => v >= 10000 ? (v / 10000).toFixed(1) + 'w' : v } },
      { type: 'value', name: '订单', position: 'right', splitLine: { show: false }, axisLabel: { color: '#8492a6' } },
    ],
    series: [
      {
        name: '销售额', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6,
        itemStyle: { color: '#409eff' }, lineStyle: { width: 2.5, color: '#409eff' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(64,158,255,0.30)' },
            { offset: 1, color: 'rgba(64,158,255,0.02)' },
          ]),
        },
        data: totals,
      },
      {
        name: '订单数', type: 'bar', yAxisIndex: 1, barWidth: 12,
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#95d475' }, { offset: 1, color: '#67c23a' },
          ]),
        },
        data: orders,
      },
    ],
  };
}

function profitOption() {
  const months = trendRows.value.map(r => r.ym);
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['营收', '成本', '利润'], right: 10, top: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 8 },
    grid: { top: 42, right: 24, bottom: 30, left: 64 },
    xAxis: { type: 'category', data: months, axisLabel: { color: '#8492a6' }, axisLine: { lineStyle: { color: '#dcdfe6' } } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f0f2f5' } }, axisLabel: { color: '#8492a6', formatter: v => v >= 10000 ? (v / 10000).toFixed(1) + 'w' : v } },
    series: [
      { name: '营收', type: 'bar', barGap: 0, barWidth: 16, itemStyle: { borderRadius: [4, 4, 0, 0], color: '#409eff' }, data: trendRows.value.map(r => +Number(r.revenue || 0).toFixed(2)) },
      { name: '成本', type: 'bar', barWidth: 16, itemStyle: { borderRadius: [4, 4, 0, 0], color: '#e6a23c' }, data: trendRows.value.map(r => +Number(r.cost || 0).toFixed(2)) },
      {
        name: '利润', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6,
        itemStyle: { color: '#67c23a' }, lineStyle: { width: 2.5, color: '#67c23a' },
        data: trendRows.value.map(r => +Number(r.profit || 0).toFixed(2)),
      },
    ],
  };
}

// ===== 导出 =====
function exportExcel() {
  let rows = [];
  let name = '报表';
  if (activeReport.value === 'sales') {
    name = '销售报表';
    rows = productRows.value.map(r => ({
      商品: r.product_name || ('商品#' + (r.product_id ?? '')),
      销量: Number(r.total_qty || 0),
      销售额: Number(money(r.total_sales)),
      成本: Number(money(r.total_cost)),
      毛利: Number(money(grossProfit(r))),
      毛利率: marginPct(r),
    }));
  } else if (activeReport.value === 'stock') {
    name = '库存报表';
    rows = stockRows.value.map(r => ({
      商品: r.product?.name || ('商品#' + (r.product_id ?? '')),
      编码: r.product?.code || '',
      结存数量: Number(r.total_qty || 0),
      平均成本: Number(money(r.avg_cost)),
      库存价值: Number(money(r.total_value)),
      状态: isLow(r) ? '低于安全库存' : '正常',
    }));
  } else {
    name = '利润报表';
    rows = trendRows.value.map(r => ({
      月份: r.ym,
      营收: Number(money(r.revenue)),
      成本: Number(money(r.cost)),
      利润: Number(money(r.profit)),
      利润率: profitMarginPct(r),
    }));
  }
  if (!rows.length) { ElMessage.warning('暂无可导出的数据'); return; }
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, name);
  const suffix = dateRange.value?.length === 2 ? `_${dateRange.value[0]}_${dateRange.value[1]}` : '';
  XLSX.writeFile(wb, `${name}${suffix}.xlsx`);
}

function onResize() { chart?.resize(); }

watch(activeReport, () => { profitUnavailable.value = false; });

onMounted(() => {
  loadReport();
  window.addEventListener('resize', onResize);
});
onUnmounted(() => {
  window.removeEventListener('resize', onResize);
  chart?.dispose();
});
</script>

<style scoped>
.reports-page { display: flex; flex-direction: column; gap: 16px; }

.filter-card :deep(.el-card__body) { padding: 16px 20px; }
.filter-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.filler { flex: 1; }
.page-title {
  font-size: 18px; font-weight: 600; color: #1f2d3d;
  display: flex; align-items: center; gap: 8px;
}

.stat-row .el-col { margin-bottom: 0; }

.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.chart-wrap { position: relative; min-height: 200px; }
.chart { width: 100%; }

.num { font-weight: 600; color: #1f2d3d; }
.text-up { color: #67c23a; font-weight: 600; }
.text-down { color: #f56c6c; font-weight: 600; }
.text-warn { color: #e6a23c; font-weight: 600; }

.prod-cell { display: flex; flex-direction: column; }
.prod-name { font-weight: 600; color: #1f2d3d; }
.prod-code { font-size: 12px; color: #8492a6; }
</style>
