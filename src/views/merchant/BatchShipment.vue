<template>
  <div class="shipment-page">
    <!-- 顶部统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="8">
        <StatCard label="待发货订单" :value="total" sub="按时发货避免超时" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="8">
        <StatCard label="本页商品数" :value="orders.reduce((s, o) => s + (o.items?.length || 0), 0)" sub="包含 SKU 总数" icon="Goods" theme="blue" />
      </el-col>
      <el-col :xs="24" :sm="8">
        <StatCard label="可选物流公司" :value="companies.length" sub="支持配置筛选" icon="Shop" theme="green" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Van /></el-icon>
            批量发货
          </span>
          <div class="hd-actions">
            <el-button size="default" :icon="Download" @click="downloadTemplate">下载 Excel 模板</el-button>
            <el-upload :show-file-list="false" :before-upload="handleImport" accept=".xlsx,.xls">
              <el-button size="default" type="primary" :icon="UploadFilled">导入运单 Excel</el-button>
            </el-upload>
          </div>
        </div>
      </template>

      <el-table v-loading="loading" :data="orders" stripe>
        <el-table-column type="selection" width="50" />
        <el-table-column prop="order_no" label="订单号" width="180" />
        <el-table-column label="收货人" width="120">
          <template #default="{ row }">{{ row.address?.name }} / {{ row.address?.phone }}</template>
        </el-table-column>
        <el-table-column label="收货地址" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.address?.province }}{{ row.address?.city }}{{ row.address?.district }}{{ row.address?.detail }}
          </template>
        </el-table-column>
        <el-table-column label="商品" width="100">
          <template #default="{ row }">{{ row.items?.length || 0 }} 件</template>
        </el-table-column>
        <el-table-column label="金额" width="100" align="right">
          <template #default="{ row }">¥{{ row.total_amount }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="openShip(row)">发货</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="page"
        :page-size="20"
        :total="total"
        background
        layout="prev, pager, next, total"
        @current-change="load"
      />
    </el-card>

    <!-- 单订单发货抽屉 -->
    <el-drawer v-model="shipDrawer" title="发货" size="40%">
      <el-form :model="shipForm" label-width="80px">
        <el-form-item label="物流公司">
          <el-select v-model="shipForm.company_code" filterable placeholder="选择" style="width:100%">
            <el-option v-for="c in companies" :key="c.code" :label="c.name" :value="c.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="运单号">
          <el-input v-model="shipForm.track_no" placeholder="请输入运单号" />
        </el-form-item>
        <el-form-item label="发货商品">
          <el-table :data="currentOrder?.items || []" size="small">
            <el-table-column prop="product_name" label="商品" show-overflow-tooltip />
            <el-table-column label="数量" width="120">
              <template #default="{ row, $index }">
                <el-input-number v-model="shipForm.items[$index].qty" :min="1" :max="row.quantity" />
              </template>
            </el-table-column>
          </el-table>
        </el-form-item>
        <el-button type="primary" :loading="shipping" @click="submitShip">确认发货</el-button>
      </el-form>
    </el-drawer>

    <!-- 批量导入结果 -->
    <el-dialog v-model="importDialog" title="批量发货结果" width="600px">
      <el-result :icon="importResult?.fail?.length ? 'warning' : 'success'">
        <template #title>
          成功 {{ importResult?.ok || 0 }} 单，失败 {{ importResult?.fail?.length || 0 }} 单
        </template>
        <template #sub-title>
          <el-table v-if="importResult?.fail?.length" :data="importResult.fail" size="small">
            <el-table-column prop="order_no" label="订单号" width="180" />
            <el-table-column prop="reason" label="失败原因" />
          </el-table>
        </template>
      </el-result>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import * as XLSX from 'xlsx'
import { ElMessage } from 'element-plus'
import { Van, Download, UploadFilled } from '@element-plus/icons-vue'
import request from '@/utils/request'
import { pickList, pickTotal } from '@/utils/resp'
import StatCard from '@/components/StatCard.vue'

const orders = ref([])
const companies = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)

const shipDrawer = ref(false)
const currentOrder = ref(null)
const shipForm = ref({ company_code: '', track_no: '', items: [] })
const shipping = ref(false)

const importDialog = ref(false)
const importResult = ref(null)

async function load() {
  loading.value = true
  try {
    const r = await request.get('/merchant/shipments/pending-orders', { params: { page: page.value } })
    orders.value = pickList(r)
    total.value = pickTotal(r)
  } finally { loading.value = false }
}

async function loadCompanies() {
  const r = await request.get('/merchant/shipments/companies')
  companies.value = pickList(r)
}

function openShip(order) {
  currentOrder.value = order
  shipForm.value = {
    company_code: '', track_no: '',
    items: (order.items || []).map(i => ({ order_item_id: i.id, qty: i.quantity })),
  }
  shipDrawer.value = true
}

async function submitShip() {
  if (!shipForm.value.company_code || !shipForm.value.track_no) {
    ElMessage.warning('请填物流公司和运单号')
    return
  }
  shipping.value = true
  try {
    await request.post(`/merchant/shipments/orders/${currentOrder.value.id}/ship`, shipForm.value)
    ElMessage.success('发货成功')
    shipDrawer.value = false
    load()
  } catch (e) {
    ElMessage.error(e.message || '发货失败')
  } finally { shipping.value = false }
}

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['订单号', '物流公司代码', '运单号'],
    ['XX202501010001', 'SF', 'SF1234567890'],
    ['XX202501010002', 'YTO', 'YT9876543210'],
  ])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '批量发货模板')
  XLSX.writeFile(wb, '批量发货模板.xlsx')
}

async function handleImport(file) {
  try {
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array' })
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 })
    const items = rows.slice(1).filter(r => r[0]).map(r => ({
      order_no: String(r[0]).trim(),
      company_code: String(r[1] || '').trim().toUpperCase(),
      track_no: String(r[2] || '').trim(),
    }))
    if (!items.length) { ElMessage.warning('未读取到有效数据'); return false }

    const r = await request.post('/merchant/shipments/batch-ship', { rows: items })
    importResult.value = r?.data && typeof r.data === 'object' ? r.data : r
    importDialog.value = true
    load()
  } catch (e) {
    ElMessage.error(e.message || '导入失败')
  }
  return false  // 阻止 Vant Upload 默认上传
}

onMounted(() => { load(); loadCompanies() })
</script>

<style scoped>
.shipment-page { display: flex; flex-direction: column; gap: 16px; padding: 0; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 10px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }
</style>
