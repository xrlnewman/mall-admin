<template>
  <div class="stocks-page">
    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="SKU 总数" :value="list.length" sub="不同 SKU" icon="Goods" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="可用库存" :value="totalAvailable" sub="件" icon="Box" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="低库存" :value="lowStockCount" sub="可用 ≤ 10" icon="Bell" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="缺货" :value="outOfStockCount" sub="可用 = 0" icon="CircleCheck" theme="pink" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Box /></el-icon>
            库存查询
          </span>
          <div class="hd-actions">
            <el-input
              v-model="keyword"
              placeholder="商品 / SKU / 仓库"
              clearable
              :prefix-icon="Search"
              style="width: 240px"
            />
            <el-select v-model="filterStatus" placeholder="库存状态" clearable style="width: 140px">
              <el-option label="正常" value="ok" />
              <el-option label="低库存" value="low" />
              <el-option label="缺货" value="out" />
            </el-select>
            <el-button type="success" :icon="Plus" @click="openMove('in')">手动入库</el-button>
            <el-button type="warning" :icon="Minus" @click="openMove('out')">手动出库</el-button>
          </div>
        </div>
      </template>

      <el-table :data="filteredList" stripe v-loading="loading">
        <el-table-column label="仓库" width="140">
          <template #default="{ row }">
            <span class="text-strong">{{ row.warehouse?.name || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="商品" min-width="220">
          <template #default="{ row }">
            <div class="cell-product">
              <el-image
                v-if="row.product?.image"
                :src="row.product.image"
                fit="cover"
                class="prod-thumb"
              />
              <div v-else class="prod-thumb prod-thumb-empty">
                <el-icon><Goods /></el-icon>
              </div>
              <div>
                <div class="prod-name">{{ row.product?.name || '-' }}</div>
                <div class="text-muted">SKU：{{ row.variant?.sku || '-' }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="总数" width="100" align="right">
          <template #default="{ row }">
            <span class="text-strong">{{ row.quantity || 0 }}</span>
          </template>
        </el-table-column>
        <el-table-column label="占用" width="100" align="right">
          <template #default="{ row }">{{ row.reserved_quantity || 0 }}</template>
        </el-table-column>
        <el-table-column label="可用" width="100" align="right">
          <template #default="{ row }">
            <span :class="availableClass(row)">
              {{ available(row) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTag(row)" effect="light" size="small">
              {{ statusText(row) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="平均成本" width="120" align="right">
          <template #default="{ row }">
            ¥ {{ Number(row.avg_cost || 0).toFixed(2) }}
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无库存" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" :title="moveType === 'in' ? '手动入库' : '手动出库'" width="520px" :close-on-click-modal="false">
      <el-form :model="form" label-width="90px">
        <el-form-item label="仓库" required>
          <el-select v-model="form.warehouse_id" placeholder="选择仓库" style="width: 100%">
            <el-option v-for="w in warehouses" :key="w.id" :label="w.name" :value="w.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商品" required>
          <el-select v-model="form.product_id" placeholder="搜索并选择商品" filterable style="width: 100%">
            <el-option v-for="p in products" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="数量" required>
          <el-input-number v-model="form.quantity" :min="0.0001" :precision="2" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item v-if="moveType === 'in'" label="单位成本" required>
          <el-input-number v-model="form.unit_cost" :min="0" :precision="2" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button :type="moveType === 'in' ? 'success' : 'warning'" :loading="saving" @click="save">确认{{ moveType === 'in' ? '入库' : '出库' }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Search, Box, Goods, Plus, Minus } from '@element-plus/icons-vue';
import { stockApi, warehouseApi, productApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const keyword = ref('');
const filterStatus = ref('');
const dialog = ref(false);
const moveType = ref('in');
const saving = ref(false);
const warehouses = ref([]);
const products = ref([]);
const emptyForm = () => ({ warehouse_id: null, product_id: null, quantity: 1, unit_cost: 0, remark: '' });
const form = ref(emptyForm());

function available(r) {
  return Number(r.quantity || 0) - Number(r.reserved_quantity || 0);
}
function statusOf(r) {
  const a = available(r);
  if (a <= 0) return 'out';
  if (a <= 10) return 'low';
  return 'ok';
}
function statusText(r) { return { ok: '正常', low: '低库存', out: '缺货' }[statusOf(r)]; }
function statusTag(r) { return { ok: 'success', low: 'warning', out: 'danger' }[statusOf(r)]; }
function availableClass(r) {
  const s = statusOf(r);
  if (s === 'out') return 'text-down';
  if (s === 'low') return 'text-warn';
  return 'text-strong';
}

const filteredList = computed(() => {
  let arr = list.value;
  const k = keyword.value.trim().toLowerCase();
  if (k) {
    arr = arr.filter(r =>
      (r.product?.name || '').toLowerCase().includes(k) ||
      (r.variant?.sku || '').toLowerCase().includes(k) ||
      (r.warehouse?.name || '').toLowerCase().includes(k)
    );
  }
  if (filterStatus.value) {
    arr = arr.filter(r => statusOf(r) === filterStatus.value);
  }
  return arr;
});

const totalAvailable = computed(() => list.value.reduce((s, r) => s + Math.max(0, available(r)), 0));
const lowStockCount = computed(() => list.value.filter(r => statusOf(r) === 'low').length);
const outOfStockCount = computed(() => list.value.filter(r => statusOf(r) === 'out').length);

async function load() {
  loading.value = true;
  try {
    list.value = (await stockApi.list()).data || [];
  } finally { loading.value = false; }
}
onMounted(load);

async function ensureOptions() {
  if (!warehouses.value.length) warehouses.value = (await warehouseApi.list()).data || [];
  if (!products.value.length) products.value = (await productApi.list({ per_page: 200 })).data || [];
}
async function openMove(type) {
  moveType.value = type;
  form.value = emptyForm();
  dialog.value = true;
  ensureOptions();
}
async function save() {
  if (!form.value.warehouse_id || !form.value.product_id) return ElMessage.warning('请选择仓库和商品');
  if (!form.value.quantity || form.value.quantity <= 0) return ElMessage.warning('数量必须大于 0');
  saving.value = true;
  try {
    if (moveType.value === 'in') await stockApi.manualIn(form.value);
    else await stockApi.manualOut(form.value);
    ElMessage.success(moveType.value === 'in' ? '入库成功' : '出库成功');
    dialog.value = false;
    load();
  } finally { saving.value = false; }
}
</script>

<style scoped>
.stocks-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 8px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cell-product { display: flex; gap: 10px; align-items: center; }
.prod-thumb {
  width: 40px; height: 40px;
  border-radius: 6px;
  flex-shrink: 0;
  background: #f5f7fa;
}
.prod-thumb-empty {
  display: flex; align-items: center; justify-content: center;
  color: #b3becc;
}
.prod-name { font-weight: 600; color: #1f2d3d; font-size: 14px; }
.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }
.text-strong { font-weight: 600; color: #1f2d3d; }
.text-warn { color: #e6a23c; font-weight: 600; }
.text-down { color: #f56c6c; font-weight: 600; }
</style>
