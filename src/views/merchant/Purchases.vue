<template>
  <div class="purchases-page">
    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="采购单总数" :value="list.length" sub="历史采购" icon="Document" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="待确认" :value="countByStatus('draft')" sub="草稿状态" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="待收货" :value="countByStatus('confirmed')" sub="已确认未入库" icon="Box" theme="purple" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="采购总额" :value="totalAmount" prefix="¥" sub="累计金额" icon="Money" theme="green" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Document /></el-icon>
            采购单管理
          </span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新建采购单</el-button>
        </div>
      </template>

      <el-tabs v-model="tab">
        <el-tab-pane label="全部" name="" />
        <el-tab-pane :label="`草稿 (${countByStatus('draft')})`" name="draft" />
        <el-tab-pane :label="`已确认 (${countByStatus('confirmed')})`" name="confirmed" />
        <el-tab-pane :label="`已入库 (${countByStatus('received')})`" name="received" />
        <el-tab-pane :label="`已取消 (${countByStatus('cancelled')})`" name="cancelled" />
      </el-tabs>

      <el-table :data="filteredList" stripe v-loading="loading">
        <el-table-column label="单号" min-width="160">
          <template #default="{ row }">
            <span class="text-strong">{{ row.order_no }}</span>
          </template>
        </el-table-column>
        <el-table-column label="供应商" min-width="160">
          <template #default="{ row }">{{ row.supplier?.name || '-' }}</template>
        </el-table-column>
        <el-table-column label="收货仓库" min-width="140">
          <template #default="{ row }">{{ row.warehouse?.name || '-' }}</template>
        </el-table-column>
        <el-table-column label="数量" width="100" align="right">
          <template #default="{ row }">{{ row.total_quantity || 0 }}</template>
        </el-table-column>
        <el-table-column label="金额" width="140" align="right">
          <template #default="{ row }">
            <span class="text-strong">¥ {{ Number(row.grand_total || 0).toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" effect="light" size="small">
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="下单日期" width="170">
          <template #default="{ row }">
            <span class="text-muted">{{ row.order_date || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'draft'" link type="primary" size="small" @click="confirm(row)">
              确认
            </el-button>
            <el-button
              v-if="row.status !== 'received' && row.status !== 'cancelled' && row.status !== 'draft'"
              link type="success" size="small" @click="receive(row)"
            >
              收货入库
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无采购单" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" title="新建采购单" width="820px" :close-on-click-modal="false" top="5vh">
      <el-form :model="form" label-width="84px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="供应商" required>
              <el-select v-model="form.supplier_id" filterable placeholder="选择供应商" style="width: 100%">
                <el-option v-for="s in suppliers" :key="s.id" :label="s.name" :value="s.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="收货仓库" required>
              <el-select v-model="form.warehouse_id" placeholder="选择仓库" style="width: 100%">
                <el-option v-for="w in warehouses" :key="w.id" :label="w.name" :value="w.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="商品明细" required>
          <div class="items-box">
            <div class="item-row item-head">
              <span class="c-prod">商品</span><span class="c-num">数量</span><span class="c-num">单价</span><span class="c-num">小计</span><span class="c-op"></span>
            </div>
            <div v-for="(it, idx) in form.items" :key="idx" class="item-row">
              <el-select v-model="it.product_id" filterable placeholder="选择商品" class="c-prod" @change="onProduct(it)">
                <el-option v-for="p in products" :key="p.id" :label="p.name" :value="p.id" />
              </el-select>
              <el-input-number v-model="it.quantity" :min="1" :precision="2" :controls="false" class="c-num" />
              <el-input-number v-model="it.unit_price" :min="0" :precision="2" :controls="false" class="c-num" />
              <span class="c-num sub">¥{{ (Number(it.quantity || 0) * Number(it.unit_price || 0)).toFixed(2) }}</span>
              <el-button class="c-op" link type="danger" :icon="Delete" @click="form.items.splice(idx, 1)" />
            </div>
            <el-button link type="primary" :icon="Plus" @click="addItem">添加商品</el-button>
          </div>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <span class="ft-total">合计：<b>¥{{ grandTotal }}</b></span>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">提交采购单</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Document, Plus, Delete } from '@element-plus/icons-vue';
import { purchaseApi, supplierApi, warehouseApi, productApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const tab = ref('');

const dialog = ref(false);
const saving = ref(false);
const suppliers = ref([]);
const warehouses = ref([]);
const products = ref([]);
const emptyForm = () => ({ supplier_id: null, warehouse_id: null, remark: '', items: [{ product_id: null, product_name: '', quantity: 1, unit_price: 0 }] });
const form = ref(emptyForm());
const grandTotal = computed(() => form.value.items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.unit_price || 0), 0).toFixed(2));

const filteredList = computed(() => {
  if (!tab.value) return list.value;
  return list.value.filter(r => r.status === tab.value);
});
function countByStatus(s) { return list.value.filter(r => r.status === s).length; }
const totalAmount = computed(() =>
  list.value.reduce((s, r) => s + Number(r.grand_total || 0), 0).toFixed(2)
);

function statusText(s) {
  return { draft: '草稿', confirmed: '已确认', received: '已入库', cancelled: '已取消' }[s] || s || '-';
}
function statusTagType(s) {
  return { draft: 'info', confirmed: 'warning', received: 'success', cancelled: 'danger' }[s] || '';
}

async function load() {
  loading.value = true;
  try {
    list.value = (await purchaseApi.list()).data || [];
  } finally { loading.value = false; }
}
onMounted(load);

async function confirm(r) {
  await purchaseApi.confirm(r.id);
  ElMessage.success('已确认');
  load();
}
async function receive(r) {
  await purchaseApi.receive(r.id);
  ElMessage.success('已入库');
  load();
}

async function openCreate() {
  form.value = emptyForm();
  dialog.value = true;
  if (!suppliers.value.length) suppliers.value = (await supplierApi.list()).data || [];
  if (!warehouses.value.length) warehouses.value = (await warehouseApi.list()).data || [];
  if (!products.value.length) products.value = (await productApi.list({ per_page: 200 })).data || [];
}
function addItem() {
  form.value.items.push({ product_id: null, product_name: '', quantity: 1, unit_price: 0 });
}
function onProduct(it) {
  const p = products.value.find(x => x.id === it.product_id);
  if (p) {
    it.product_name = p.name;
    if (!it.unit_price) it.unit_price = Number(p.purchase_price ?? p.cost_price ?? 0);
  }
}
async function save() {
  if (!form.value.supplier_id || !form.value.warehouse_id) return ElMessage.warning('请选择供应商和仓库');
  const items = form.value.items.filter(it => it.product_id && it.quantity > 0);
  if (!items.length) return ElMessage.warning('请至少添加一条有效商品明细');
  saving.value = true;
  try {
    await purchaseApi.create({ ...form.value, items });
    ElMessage.success('采购单已创建');
    dialog.value = false;
    load();
  } finally { saving.value = false; }
}
</script>

<style scoped>
.purchases-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { font-weight: 600; color: #1f2d3d; }

.items-box { width: 100%; }
.item-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.item-row .c-prod { flex: 2; }
.item-row .c-num { flex: 1; text-align: right; }
.item-row .c-op { flex: 0 0 32px; }
.item-head { color: #8492a6; font-size: 12px; margin-bottom: 4px; }
.item-row .sub { font-weight: 600; color: #1f2d3d; }
.ft-total { margin-right: auto; font-size: 14px; color: #606266; }
.ft-total b { color: #f56c6c; font-size: 16px; }
</style>
