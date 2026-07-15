<template>
  <div class="coupons-page">
    <!-- 统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="优惠券总数" :value="list.length" sub="已创建券种" icon="Ticket" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="累计发行" :value="totalIssued" sub="发行总量" icon="Tickets" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已领取" :value="totalReceived" sub="用户已领" icon="User" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已使用" :value="totalUsed" sub="实际核销" icon="CircleCheck" theme="purple" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Ticket /></el-icon>
            优惠券管理
          </span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新建优惠券</el-button>
        </div>
      </template>
      <el-table :data="list" stripe v-loading="loading">
        <el-table-column prop="name" label="券名" />
        <el-table-column label="面额" width="120">
          <template #default="{ row }">
            {{ row.type === 'amount' ? `¥${row.discount}` : `${(row.discount * 10).toFixed(1)}折` }}
          </template>
        </el-table-column>
        <el-table-column label="使用门槛" width="120">
          <template #default="{ row }">满 ¥{{ row.min_amount }}</template>
        </el-table-column>
        <el-table-column label="发行/已领/已用" width="160">
          <template #default="{ row }">{{ row.total }} / {{ row.received }} / {{ row.used || 0 }}</template>
        </el-table-column>
        <el-table-column label="活动期" width="200">
          <template #default="{ row }">
            <div style="font-size: 12px">{{ row.starts_at || '不限' }}</div>
            <div style="font-size: 12px; color: #999">→ {{ row.ends_at || '不限' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="领券中心" width="100">
          <template #default="{ row }"><el-switch v-model="row.is_in_center" @change="toggleCenter(row)" /></template>
        </el-table-column>
        <el-table-column label="启用" width="80">
          <template #default="{ row }"><el-switch v-model="row.enabled" @change="toggleEnable(row)" /></template>
        </el-table-column>
        <el-table-column label="操作" width="100">
          <template #default="{ row }">
            <el-button size="small" type="danger" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" title="新建优惠券" width="600px">
      <el-form :model="form" label-width="120px">
        <el-form-item label="券名"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="券类型">
          <el-radio-group v-model="form.type">
            <el-radio label="amount">满减券</el-radio>
            <el-radio label="discount">折扣券</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="form.type === 'amount' ? '减免金额' : '折扣率'">
          <el-input-number v-model="form.discount" :min="0.01" :max="form.type === 'discount' ? 1 : 99999" :precision="2" />
          <span v-if="form.type === 'discount'" style="margin-left: 8px; color: #999">如 0.8 = 8折</span>
        </el-form-item>
        <el-form-item label="使用门槛"><el-input-number v-model="form.min_amount" :min="0" :precision="2" /> 元起</el-form-item>
        <el-form-item label="发行总量"><el-input-number v-model="form.total" :min="1" /></el-form-item>
        <el-form-item label="每人限领"><el-input-number v-model="form.per_user_limit" :min="1" /></el-form-item>
        <el-form-item label="活动开始">
          <el-date-picker v-model="form.starts_at" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="活动结束">
          <el-date-picker v-model="form.ends_at" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="放入领券中心"><el-switch v-model="form.is_in_center" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Ticket, Plus } from '@element-plus/icons-vue'
import request from '@/utils/request'
import { pickList } from '@/utils/resp'
import StatCard from '@/components/StatCard.vue'
const list = ref([])
const totalIssued = computed(() => list.value.reduce((s, r) => s + Number(r.total || 0), 0))
const totalReceived = computed(() => list.value.reduce((s, r) => s + Number(r.received || 0), 0))
const totalUsed = computed(() => list.value.reduce((s, r) => s + Number(r.used || 0), 0))
const loading = ref(false)
const dialog = ref(false)
const saving = ref(false)
const form = ref({})
async function load() {
  loading.value = true
  try {
    const r = await request.get('/merchant/coupons')
    list.value = pickList(r)
  } finally { loading.value = false }
}
function openCreate() {
  form.value = { name: '', type: 'amount', discount: 10, min_amount: 0, total: 100, per_user_limit: 1, is_in_center: true, starts_at: '', ends_at: '' }
  dialog.value = true
}
async function save() {
  saving.value = true
  try {
    await request.post('/merchant/coupons', form.value)
    ElMessage.success('已保存'); dialog.value = false; load()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}
async function toggleCenter(row) { await request.put(`/merchant/coupons/${row.id}`, { is_in_center: row.is_in_center }) }
async function toggleEnable(row) { await request.put(`/merchant/coupons/${row.id}`, { enabled: row.enabled }) }
async function del(row) {
  await ElMessageBox.confirm(`删除 ${row.name}?`, '提示', { type: 'warning' })
  await request.delete(`/merchant/coupons/${row.id}`)
  ElMessage.success('已删除'); load()
}
onMounted(load)
</script>
<style scoped>
.coupons-page { display: flex; flex-direction: column; gap: 16px; padding: 0; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }
</style>
