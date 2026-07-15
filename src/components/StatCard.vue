<template>
  <div class="stat-card" :class="`stat-card--${theme}`">
    <div class="stat-card__main">
      <div class="stat-card__label">{{ label }}</div>
      <div class="stat-card__value">
        <span class="prefix" v-if="prefix">{{ prefix }}</span>{{ displayValue }}<span class="suffix" v-if="suffix">{{ suffix }}</span>
      </div>
      <div class="stat-card__delta" v-if="delta !== null && delta !== undefined">
        <el-icon v-if="delta >= 0"><CaretTop /></el-icon>
        <el-icon v-else><CaretBottom /></el-icon>
        <span :class="delta >= 0 ? 'up' : 'down'">{{ Math.abs(Number(delta)).toFixed(1) }}%</span>
        <span class="muted">{{ deltaLabel }}</span>
      </div>
      <div class="stat-card__sub" v-else-if="sub">{{ sub }}</div>
    </div>
    <div class="stat-card__icon">
      <el-icon :size="28"><component :is="iconComp" /></el-icon>
    </div>
    <div class="stat-card__decor" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import {
  CaretTop, CaretBottom,
  DataLine, ShoppingCart, Goods, User, Money, Wallet, Tickets, TrendCharts, Shop,
  CircleCheck, Ticket, Bell, CreditCard, Box, Document, Sell, Present, Trophy,
} from '@element-plus/icons-vue'

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [Number, String], default: 0 },
  prefix: { type: String, default: '' },
  suffix: { type: String, default: '' },
  delta: { type: [Number, String, null], default: null },
  deltaLabel: { type: String, default: '较昨日' },
  sub: { type: String, default: '' },
  icon: { type: [String, Object, Function], default: 'DataLine' },
  theme: { type: String, default: 'blue' }, // blue / green / orange / pink / purple / cyan
})

const ICONS = {
  DataLine, ShoppingCart, Goods, User, Money, Wallet, Tickets, TrendCharts, Shop,
  CircleCheck, Ticket, Bell, CreditCard, Box, Document, Sell, Present, Trophy,
}
const iconComp = computed(() => {
  if (typeof props.icon === 'string') return ICONS[props.icon] || DataLine
  return props.icon
})

const displayValue = computed(() => {
  const v = props.value
  if (v == null || v === '') return '0'
  if (typeof v === 'string') return v
  // 大数字简洁化
  if (v >= 100000000) return (v / 100000000).toFixed(2) + '亿'
  if (v >= 10000) return (v / 10000).toFixed(2) + '万'
  return Number(v).toLocaleString()
})
</script>

<style scoped>
.stat-card {
  position: relative;
  background: #fff;
  border-radius: 12px;
  padding: 22px 24px;
  box-shadow: 0 1px 2px rgba(0, 21, 41, 0.04), 0 4px 16px rgba(0, 21, 41, 0.04);
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  transition: transform 0.2s, box-shadow 0.2s;
  min-height: 120px;
}
.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 24px rgba(64, 158, 255, 0.15);
}

.stat-card__main { flex: 1; min-width: 0; z-index: 2; }
.stat-card__label { color: #8492a6; font-size: 13px; margin-bottom: 8px; }
.stat-card__value {
  font-size: 28px;
  font-weight: 700;
  color: #1f2d3d;
  line-height: 1.2;
  letter-spacing: -0.5px;
}
.stat-card__value .prefix { font-size: 18px; margin-right: 2px; color: #8492a6; font-weight: 500; }
.stat-card__value .suffix { font-size: 14px; margin-left: 2px; color: #8492a6; font-weight: 500; }

.stat-card__delta {
  margin-top: 10px;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.stat-card__delta .up   { color: #67c23a; font-weight: 600; }
.stat-card__delta .down { color: #f56c6c; font-weight: 600; }
.stat-card__delta .muted { color: #b3becc; margin-left: 4px; }
.stat-card__sub { margin-top: 10px; color: #b3becc; font-size: 12px; }

.stat-card__icon {
  width: 48px; height: 48px;
  border-radius: 12px;
  display: flex; justify-content: center; align-items: center;
  color: #fff;
  z-index: 2;
  box-shadow: 0 4px 12px rgba(0,0,0,0.08);
}
.stat-card__decor {
  position: absolute;
  right: -30px; top: -30px;
  width: 120px; height: 120px;
  border-radius: 50%;
  opacity: 0.07;
  z-index: 1;
}

/* themes */
.stat-card--blue .stat-card__icon   { background: linear-gradient(135deg, #409eff, #60a5fa); }
.stat-card--blue .stat-card__decor  { background: #409eff; }
.stat-card--green .stat-card__icon  { background: linear-gradient(135deg, #67c23a, #95d475); }
.stat-card--green .stat-card__decor { background: #67c23a; }
.stat-card--orange .stat-card__icon { background: linear-gradient(135deg, #e6a23c, #f8b96d); }
.stat-card--orange .stat-card__decor{ background: #e6a23c; }
.stat-card--pink .stat-card__icon   { background: linear-gradient(135deg, #f56c6c, #ff9595); }
.stat-card--pink .stat-card__decor  { background: #f56c6c; }
.stat-card--purple .stat-card__icon { background: linear-gradient(135deg, #6366f1, #8b85ff); }
.stat-card--purple .stat-card__decor{ background: #6366f1; }
.stat-card--cyan .stat-card__icon   { background: linear-gradient(135deg, #11cdef, #6cf0ff); }
.stat-card--cyan .stat-card__decor  { background: #11cdef; }
</style>
