<template>
  <div class="orders-page">
    <el-card shadow="never">
      <el-tabs v-model="filters.status" @tab-change="reload">
        <el-tab-pane label="全部" name="" />
        <el-tab-pane label="待付款" name="pending_pay" />
        <el-tab-pane label="待发货" name="paid" />
        <el-tab-pane label="待收货" name="shipped" />
        <el-tab-pane label="已完成" name="completed" />
        <el-tab-pane label="已取消" name="cancelled" />
      </el-tabs>

      <div class="toolbar">
        <el-input
          v-model="filters.keyword"
          placeholder="订单号 / 收件人手机"
          clearable
          :prefix-icon="Search"
          style="width:240px"
          @keyup.enter="reload"
        />
        <el-date-picker
          v-model="filters.dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="下单开始"
          end-placeholder="下单结束"
          value-format="YYYY-MM-DD"
          style="width:280px"
        />
        <el-button type="primary" :icon="Search" @click="reload">查询</el-button>
        <el-button :icon="Refresh" @click="resetFilters">重置</el-button>
        <div class="filler" />
        <el-button v-if="canShipSelected" type="primary" :icon="Van" @click="$router.push('/merchant/batch-shipment')">
          批量发货
        </el-button>
      </div>

      <el-table :data="list" v-loading="loading" stripe class="mt-12" @selection-change="onSelect">
        <el-table-column type="selection" width="44" :selectable="r => r.status === 'paid'" />
        <el-table-column label="订单号" min-width="170">
          <template #default="{ row }">
            <el-link type="primary" :underline="false" @click="$router.push(`/merchant/mall-orders/${row.id}`)">
              {{ row.order_no }}
            </el-link>
          </template>
        </el-table-column>
        <el-table-column label="买家" min-width="160">
          <template #default="{ row }">
            <div class="cell-buyer">
              <el-avatar :size="32" :src="row.user?.avatar">
                {{ (row.user?.nickname || row.ship_name || 'U').charAt(0) }}
              </el-avatar>
              <div>
                <div>{{ row.user?.nickname || row.ship_name || '匿名' }}</div>
                <div class="text-muted">{{ row.user?.phone || row.ship_phone || '-' }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="120" align="right">
          <template #default="{ row }">
            <span class="text-strong text-warn">¥ {{ Number(row.grand_total || 0).toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="收件人" min-width="120">
          <template #default="{ row }">
            <div>{{ row.ship_name || '-' }}</div>
            <div class="text-muted">{{ row.ship_phone || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="170">
          <template #default="{ row }"><span class="text-muted">{{ formatTime(row.created_at) }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="$router.push(`/merchant/mall-orders/${row.id}`)">详情</el-button>
            <el-button v-if="row.status === 'paid'" link type="success" size="small" @click="showShip(row)">发货</el-button>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无订单" /></template>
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

    <el-dialog v-model="dialog" title="订单发货" width="460px">
      <el-form ref="shipFormRef" :model="shipForm" :rules="shipRules" label-width="90px">
        <el-form-item label="物流公司" prop="shipping_company">
          <el-input v-model="shipForm.shipping_company" placeholder="如 顺丰速运 / 中通快递" />
        </el-form-item>
        <el-form-item label="运单号" prop="tracking_no">
          <el-input v-model="shipForm.tracking_no" placeholder="请输入运单号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="shipping" @click="ship">确认发货</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import dayjs from 'dayjs';
import { ElMessage } from 'element-plus';
import { Search, Refresh, Van } from '@element-plus/icons-vue';
import { mallOrderApi } from '@/api';

const list = ref([]);
const loading = ref(false);
const page = ref(1);
const total = ref(0);
const filters = reactive({ keyword: '', status: '', dateRange: [] });
const selected = ref([]);

const dialog = ref(false);
const current = ref(null);
const shipping = ref(false);
const shipFormRef = ref(null);
const shipForm = ref({ shipping_company: '', tracking_no: '' });
const shipRules = {
  shipping_company: [{ required: true, message: '请填物流公司', trigger: 'blur' }, { min: 2, max: 50, message: '2-50 字符' }],
  tracking_no: [{ required: true, message: '请填运单号', trigger: 'blur' }, { pattern: /^[A-Za-z0-9-]{6,30}$/, message: '运单号格式不正确' }],
};

const canShipSelected = computed(() => selected.value.length > 0);

async function reload() {
  loading.value = true;
  try {
    const params = { page: page.value, per_page: 20, keyword: filters.keyword, status: filters.status };
    if (filters.dateRange?.length === 2) {
      params.start_date = filters.dateRange[0];
      params.end_date = filters.dateRange[1];
    }
    const r = await mallOrderApi.list(params);
    list.value = r.data || r.list || [];
    total.value = r.total || 0;
  } finally { loading.value = false; }
}

function resetFilters() {
  filters.keyword = ''; filters.status = ''; filters.dateRange = [];
  page.value = 1; reload();
}

function onSelect(rows) { selected.value = rows; }

function showShip(row) {
  current.value = row;
  shipForm.value = { shipping_company: '', tracking_no: '' };
  dialog.value = true;
}
async function ship() {
  if (!shipFormRef.value) return;
  try { await shipFormRef.value.validate() } catch { return }
  shipping.value = true;
  try {
    await mallOrderApi.ship(current.value.id, shipForm.value);
    ElMessage.success('已发货');
    dialog.value = false;
    reload();
  } catch (e) { ElMessage.error(e.message || '发货失败') }
  finally { shipping.value = false; }
}

function statusText(s) { return { pending_pay: '待付款', paid: '待发货', shipped: '待收货', completed: '已完成', cancelled: '已取消', refunded: '已退款' }[s] || s || '-'; }
function statusType(s) { return { pending_pay: 'warning', paid: 'primary', shipped: 'info', completed: 'success', cancelled: 'danger', refunded: 'info' }[s] || ''; }
function formatTime(t) { return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '-'; }

onMounted(reload);
</script>

<style scoped>
.orders-page {}
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.filler { flex: 1; }
.cell-buyer { display: flex; align-items: center; gap: 10px; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { color: #1f2d3d; font-weight: 600; }
.text-warn { color: #e6a23c; }
.mt-12 { margin-top: 12px; }
</style>
