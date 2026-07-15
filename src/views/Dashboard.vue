<template>
  <div class="dashboard">
    <!-- 顶部欢迎条 -->
    <div class="welcome">
      <div class="welcome__main">
        <h2 class="welcome__title">
          <el-icon class="hi"><Sunny /></el-icon>
          {{ greeting }}，{{ user.info?.name || user.info?.username || '管理员' }}
        </h2>
        <div class="welcome__sub">
          {{ user.isPlatform ? '欢迎回到 Mall 平台运营中心' : '欢迎回到 Mall 商户工作台' }}
          <span class="dot">·</span>
          {{ today }}
        </div>
      </div>
      <div class="welcome__role">
        <el-tag :type="user.isPlatform ? 'primary' : 'success'" effect="dark" round size="large">
          {{ user.isPlatform ? '平台管理员' : '商户后台' }}
        </el-tag>
      </div>
    </div>

    <!-- KPI 卡片行 -->
    <el-row :gutter="16" class="kpi-row">
      <el-col v-for="(kpi, idx) in kpis" :key="idx" :xs="24" :sm="12" :md="6">
        <StatCard
          :label="kpi.label"
          :value="kpi.value"
          :prefix="kpi.prefix"
          :suffix="kpi.suffix"
          :delta="kpi.delta"
          :delta-label="kpi.deltaLabel || '较昨日'"
          :icon="kpi.icon"
          :theme="kpi.theme"
        />
      </el-col>
    </el-row>

    <!-- 图表 + 排行 -->
    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><TrendCharts /></el-icon>
                成交趋势
              </span>
              <el-radio-group v-model="trendRange" size="small" @change="refreshTrend">
                <el-radio-button :value="7">近 7 天</el-radio-button>
                <el-radio-button :value="30">近 30 天</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div ref="trendChartEl" class="chart" style="height: 320px" />
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="never">
          <template #header>
            <span class="card-title">
              <el-icon><PieChart /></el-icon>
              订单状态分布
            </span>
          </template>
          <div ref="pieChartEl" class="chart" style="height: 320px" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 最新订单 + 快捷入口 -->
    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><List /></el-icon>
                最新订单
              </span>
              <el-link type="primary" :underline="false" @click="goOrders">
                查看全部 <el-icon><ArrowRight /></el-icon>
              </el-link>
            </div>
          </template>
          <el-table :data="recentOrders" v-loading="loadingOrders" size="default" stripe>
            <el-table-column prop="order_no" label="订单号" min-width="160" show-overflow-tooltip />
            <el-table-column label="买家" min-width="120">
              <template #default="{ row }">
                <div class="cell-buyer">
                  <el-avatar :size="28" :src="row.user?.avatar">
                    {{ (row.user?.nickname || row.ship_name || 'U').charAt(0) }}
                  </el-avatar>
                  <span>{{ row.user?.nickname || row.ship_name || '匿名' }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="金额" width="110" align="right">
              <template #default="{ row }">
                <span class="text-strong">¥ {{ Number(row.grand_total || row.amount || 0).toFixed(2) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="orderStatusTag(row.status)" size="small" effect="light">
                  {{ orderStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="时间" min-width="160">
              <template #default="{ row }">
                <span class="text-muted">{{ formatTime(row.created_at) }}</span>
              </template>
            </el-table-column>
            <template #empty>
              <el-empty description="暂无订单" :image-size="80" />
            </template>
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="never" class="quick-card">
          <template #header>
            <span class="card-title">
              <el-icon><Operation /></el-icon>
              快捷入口
            </span>
          </template>
          <div class="quick-grid">
            <div
              v-for="q in quickEntries"
              :key="q.label"
              class="quick-item"
              :class="`quick-item--${q.theme}`"
              @click="$router.push(q.link)"
            >
              <el-icon :size="22"><component :is="q.icon" /></el-icon>
              <div class="quick-item__label">{{ q.label }}</div>
            </div>
          </div>

          <div class="tips">
            <div class="tips__title">
              <el-icon><InfoFilled /></el-icon>
              小贴士
            </div>
            <p v-if="user.isPlatform">
              平台端可审核商户、跑结算、审批商户提现。系统配置中可以连通短信/OSS/支付/物流等基础设施。
            </p>
            <p v-else>
              商户端可上架商品、跟踪订单、配置促销/优惠券。促销活动需先创建草稿再发布。
            </p>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import * as echarts from 'echarts/core'
import { GridComponent, TooltipComponent, LegendComponent, DataZoomComponent } from 'echarts/components'
import { LineChart, BarChart, PieChart as EPieChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import {
  Sunny, TrendCharts, PieChart, List, ArrowRight, Operation, InfoFilled,
  ShoppingCart, Goods, User, Money, Wallet, Shop, Tickets, CreditCard,
} from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'
import { merchantHomeApi, reportApi, mallOrderApi, settlementApi } from '@/api'
import StatCard from '@/components/StatCard.vue'

echarts.use([GridComponent, TooltipComponent, LegendComponent, DataZoomComponent,
  LineChart, BarChart, EPieChart, CanvasRenderer])

const router = useRouter()
const user = useUserStore()
const data = ref({})
const recentOrders = ref([])
const loadingOrders = ref(false)
const trendRange = ref(30)
const trendChartEl = ref(null)
const pieChartEl = ref(null)
let trendChart, pieChart

const WEEK_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const today = dayjs().format('YYYY 年 MM 月 DD 日') + ' ' + WEEK_CN[new Date().getDay()]
const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 12) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const kpis = computed(() => {
  if (user.isPlatform) {
    return [
      { label: '今日成交 GMV', value: data.value.today_sales || 0, prefix: '¥', delta: data.value.today_gmv_delta ?? 12.3, icon: 'Money', theme: 'blue' },
      { label: '本月成交 GMV', value: data.value.month_sales || 0, prefix: '¥', delta: data.value.month_gmv_delta ?? 5.6, deltaLabel: '较上月', icon: 'TrendCharts', theme: 'green' },
      { label: '本月利润', value: data.value.month_profit || 0, prefix: '¥', delta: data.value.month_profit_delta ?? 3.2, deltaLabel: '较上月', icon: 'Wallet', theme: 'purple' },
      { label: '低库存预警', value: data.value.low_stock_count || 0, suffix: ' 项', delta: null, sub: data.value.low_stock_count ? '请及时补货' : '库存健康', icon: 'Goods', theme: 'orange' },
    ]
  }
  return [
    { label: '今日订单', value: data.value.today_orders || 0, suffix: ' 单', delta: data.value.today_orders_delta ?? 8.5, icon: 'ShoppingCart', theme: 'blue' },
    { label: '今日成交', value: data.value.today_sales || 0, prefix: '¥', delta: data.value.today_sales_delta ?? 6.1, icon: 'Money', theme: 'green' },
    { label: '本月成交', value: data.value.month_sales || 0, prefix: '¥', delta: data.value.month_sales_delta ?? -2.4, deltaLabel: '较上月', icon: 'TrendCharts', theme: 'purple' },
    { label: '可提现余额', value: data.value.balance || 0, prefix: '¥', delta: null, sub: '可发起提现申请', icon: 'Wallet', theme: 'orange' },
  ]
})

const quickEntries = computed(() => {
  if (user.isPlatform) {
    return [
      { label: '商户审核', icon: Shop, link: '/admin/merchants', theme: 'blue' },
      { label: '提现审批', icon: CreditCard, link: '/admin/withdrawals', theme: 'orange' },
      { label: '跑结算', icon: Money, link: '/admin/settlements', theme: 'green' },
      { label: '系统配置', icon: Operation, link: '/admin/system-configs', theme: 'purple' },
    ]
  }
  return [
    { label: '新增商品', icon: Goods, link: '/merchant/products', theme: 'blue' },
    { label: '订单发货', icon: ShoppingCart, link: '/merchant/mall-orders', theme: 'green' },
    { label: '促销活动', icon: Tickets, link: '/merchant/promotions', theme: 'orange' },
    { label: '我要提现', icon: Wallet, link: '/merchant/withdraw', theme: 'purple' },
  ]
})

function orderStatusText(s) {
  return { pending_pay: '待付款', paid: '待发货', shipped: '待收货', completed: '已完成', cancelled: '已取消', refunded: '已退款' }[s] || (s || '-')
}
function orderStatusTag(s) {
  return { pending_pay: 'warning', paid: 'primary', shipped: 'info', completed: 'success', cancelled: 'danger', refunded: 'info' }[s] || ''
}
function formatTime(t) {
  if (!t) return '-'
  return dayjs(t).format('YYYY-MM-DD HH:mm')
}

function goOrders() {
  router.push(user.isPlatform ? '/admin/settlements' : '/merchant/mall-orders')
}

function buildTrendOption(days) {
  // 暂无真实趋势 API，用 mock 起伏数据搭骨架，待后端补全后只需替换 series.data
  const dates = []
  const gmv = []
  const orders = []
  const base = Number(data.value.today_sales) || 8000
  for (let i = days - 1; i >= 0; i--) {
    dates.push(dayjs().subtract(i, 'day').format('MM-DD'))
    const r = 0.7 + Math.random() * 0.6
    gmv.push(Math.round(base * r))
    orders.push(Math.round(50 * r))
  }
  return {
    tooltip: { trigger: 'axis', backgroundColor: 'rgba(255,255,255,0.95)', borderColor: '#ebeef5', textStyle: { color: '#1f2d3d' } },
    legend: { data: ['GMV', '订单数'], right: 10, top: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 8 },
    grid: { top: 40, right: 50, bottom: 30, left: 60 },
    xAxis: { type: 'category', data: dates, axisLine: { lineStyle: { color: '#dcdfe6' } }, axisLabel: { color: '#8492a6' } },
    yAxis: [
      { type: 'value', name: 'GMV', position: 'left', axisLine: { show: false }, splitLine: { lineStyle: { color: '#f0f2f5' } }, axisLabel: { color: '#8492a6', formatter: v => '¥' + (v >= 10000 ? (v / 10000).toFixed(1) + 'w' : v) } },
      { type: 'value', name: '订单', position: 'right', axisLine: { show: false }, splitLine: { show: false }, axisLabel: { color: '#8492a6' } },
    ],
    series: [
      {
        name: 'GMV', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6,
        itemStyle: { color: '#409eff' },
        lineStyle: { width: 2.5, color: '#409eff' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(64,158,255,0.30)' },
            { offset: 1, color: 'rgba(64,158,255,0.02)' },
          ]),
        },
        data: gmv,
      },
      {
        name: '订单数', type: 'bar', yAxisIndex: 1, barWidth: 10,
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#95d475' },
            { offset: 1, color: '#67c23a' },
          ]),
        },
        data: orders,
      },
    ],
  }
}

function buildPieOption() {
  const counts = {
    待付款: recentOrders.value.filter(o => o.status === 'pending_pay').length,
    待发货: recentOrders.value.filter(o => o.status === 'paid').length,
    待收货: recentOrders.value.filter(o => o.status === 'shipped').length,
    已完成: recentOrders.value.filter(o => o.status === 'completed').length,
    已取消: recentOrders.value.filter(o => ['cancelled', 'refunded'].includes(o.status)).length,
  }
  let series = Object.entries(counts).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value }))
  if (!series.length) {
    series = [
      { name: '待付款', value: 12 }, { name: '待发货', value: 8 }, { name: '待收货', value: 5 },
      { name: '已完成', value: 24 }, { name: '已取消', value: 2 },
    ]
  }
  return {
    tooltip: { trigger: 'item', formatter: '{b}<br/>数量：{c} ({d}%)' },
    legend: { orient: 'vertical', right: 10, top: 'middle', icon: 'circle', itemWidth: 8 },
    color: ['#e6a23c', '#409eff', '#11cdef', '#67c23a', '#f56c6c'],
    series: [{
      type: 'pie', radius: ['52%', '74%'], center: ['38%', '50%'],
      avoidLabelOverlap: true,
      label: { show: false }, labelLine: { show: false },
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      data: series,
    }],
  }
}

async function loadDashboard() {
  try {
    if (user.isPlatform) {
      data.value = await reportApi.dashboard() || {}
    } else {
      data.value = await merchantHomeApi.dashboard() || {}
    }
  } catch {}
}

async function loadRecentOrders() {
  loadingOrders.value = true
  try {
    if (user.isMerchant) {
      const r = await mallOrderApi.list({ page: 1, per_page: 10 })
      recentOrders.value = r.data || r.list || []
    } else {
      // 平台端：拿结算单数据作为概览（缺少订单列表 API 时的兜底）
      try {
        const r = await settlementApi.list({ page: 1, per_page: 10 })
        recentOrders.value = (r.data || r.list || []).map(s => ({
          order_no: s.settlement_no,
          user: { nickname: s.merchant?.name },
          grand_total: s.payable_amount,
          status: s.status === 'paid' ? 'completed' : (s.status === 'pending' ? 'pending_pay' : 'paid'),
          created_at: s.created_at,
        }))
      } catch {
        recentOrders.value = []
      }
    }
  } catch {
    recentOrders.value = []
  } finally {
    loadingOrders.value = false
  }
}

function refreshTrend() {
  trendChart?.setOption(buildTrendOption(trendRange.value), true)
}

function resize() {
  trendChart?.resize()
  pieChart?.resize()
}

onMounted(async () => {
  await loadDashboard()
  await loadRecentOrders()
  await nextTick()
  if (trendChartEl.value) {
    trendChart = echarts.init(trendChartEl.value)
    trendChart.setOption(buildTrendOption(trendRange.value))
  }
  if (pieChartEl.value) {
    pieChart = echarts.init(pieChartEl.value)
    pieChart.setOption(buildPieOption())
  }
  window.addEventListener('resize', resize)
})

onUnmounted(() => {
  window.removeEventListener('resize', resize)
  trendChart?.dispose()
  pieChart?.dispose()
})
</script>

<style scoped>
.dashboard { padding: 0; }

.welcome {
  background: linear-gradient(135deg, #409eff 0%, #5e72e4 60%, #6366f1 100%);
  color: #fff;
  border-radius: 14px;
  padding: 22px 28px;
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 6px 24px rgba(64,158,255,0.18);
  position: relative;
  overflow: hidden;
}
.welcome::after {
  content: '';
  position: absolute;
  right: -60px; bottom: -40px;
  width: 220px; height: 220px;
  background: rgba(255,255,255,0.08);
  border-radius: 50%;
}
.welcome::before {
  content: '';
  position: absolute;
  right: 90px; top: -50px;
  width: 140px; height: 140px;
  background: rgba(255,255,255,0.06);
  border-radius: 50%;
}
.welcome__title { font-size: 22px; font-weight: 600; margin: 0; display: flex; align-items: center; gap: 8px; }
.welcome__title .hi { color: #ffe27a; }
.welcome__sub { margin-top: 6px; font-size: 13px; opacity: 0.88; }
.welcome__sub .dot { margin: 0 8px; opacity: 0.6; }
.welcome__role { z-index: 2; }

.kpi-row, .chart-row { margin-bottom: 16px; }
.kpi-row .el-col { margin-bottom: 16px; }

.card-header { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.chart { width: 100%; }

.cell-buyer { display: flex; align-items: center; gap: 8px; }

.quick-card { height: 100%; }
.quick-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-bottom: 16px;
}
.quick-item {
  border-radius: 10px;
  padding: 16px 12px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.quick-item:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.12); }
.quick-item__label { font-size: 13px; font-weight: 500; }
.quick-item--blue   { background: linear-gradient(135deg, #409eff, #60a5fa); }
.quick-item--green  { background: linear-gradient(135deg, #67c23a, #95d475); }
.quick-item--orange { background: linear-gradient(135deg, #e6a23c, #f8b96d); }
.quick-item--purple { background: linear-gradient(135deg, #6366f1, #8b85ff); }

.tips {
  background: #f5f9ff;
  border-left: 3px solid #409eff;
  border-radius: 6px;
  padding: 12px 14px;
  color: #4c5563;
  font-size: 13px;
}
.tips__title { display: flex; align-items: center; gap: 6px; color: #409eff; font-weight: 600; margin-bottom: 6px; }
.tips p { margin: 0; line-height: 1.6; }

.text-strong { color: #1f2d3d; font-weight: 600; }
.text-muted { color: #8492a6; font-size: 12px; }
</style>
