<template>
  <div class="promo-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="card-title">
            <el-icon><Sell /></el-icon>
            促销活动管理
          </span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新建{{ tabName }}活动</el-button>
        </div>
      </template>
      <el-tabs v-model="tab" @tab-change="load" class="promo-tabs">
        <el-tab-pane label="拼团活动" name="group-buy">
          <PromotionTable :list="list" :loading="loading" type="group-buy" @refresh="load" @new="openCreate" />
        </el-tab-pane>
        <el-tab-pane label="秒杀活动" name="seckill">
          <PromotionTable :list="list" :loading="loading" type="seckill" @refresh="load" @new="openCreate" />
        </el-tab-pane>
        <el-tab-pane label="砍价活动" name="bargain">
          <PromotionTable :list="list" :loading="loading" type="bargain" @refresh="load" @new="openCreate" />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog v-model="dialog" :title="`新建${tabName}活动`" width="600px">
      <el-form :model="form" label-width="120px">
        <el-form-item label="商品 ID"><el-input-number v-model="form.product_id" :min="1" /></el-form-item>
        <el-form-item label="活动名称"><el-input v-model="form.name" /></el-form-item>
        <template v-if="tab === 'group-buy'">
          <el-form-item label="拼团价"><el-input-number v-model="form.group_price" :min="0.01" :precision="2" /></el-form-item>
          <el-form-item label="成团人数"><el-input-number v-model="form.group_size" :min="2" :max="99" /></el-form-item>
          <el-form-item label="单团有效"><el-input-number v-model="form.valid_hours" :min="1" :max="240" /> 小时</el-form-item>
          <el-form-item label="活动总库存"><el-input-number v-model="form.total_stock" :min="0" /></el-form-item>
        </template>
        <template v-if="tab === 'seckill'">
          <el-form-item label="秒杀价"><el-input-number v-model="form.seckill_price" :min="0.01" :precision="2" /></el-form-item>
          <el-form-item label="秒杀库存"><el-input-number v-model="form.stock" :min="1" /></el-form-item>
          <el-form-item label="每人限购"><el-input-number v-model="form.limit_per_user" :min="1" /></el-form-item>
        </template>
        <template v-if="tab === 'bargain'">
          <el-form-item label="起价"><el-input-number v-model="form.start_price" :min="0.01" :precision="2" /></el-form-item>
          <el-form-item label="底价"><el-input-number v-model="form.floor_price" :min="0.01" :precision="2" /></el-form-item>
          <el-form-item label="最多助力"><el-input-number v-model="form.max_helpers" :min="2" :max="99" /></el-form-item>
          <el-form-item label="单刀范围">
            <el-input-number v-model="form.min_cut" :min="0.01" :precision="2" /> ~
            <el-input-number v-model="form.max_cut" :precision="2" />
          </el-form-item>
          <el-form-item label="有效"><el-input-number v-model="form.valid_hours" :min="1" /> 小时</el-form-item>
        </template>
        <el-form-item label="开始时间">
          <el-date-picker v-model="form.starts_at" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-date-picker v-model="form.ends_at" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存草稿</el-button>
        <el-button type="success" :loading="saving" @click="saveAndPublish">保存并发布</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, h } from 'vue'
import { ElMessage, ElButton, ElTable, ElTableColumn } from 'element-plus'
import { Sell, Plus } from '@element-plus/icons-vue'
import request from '@/utils/request'
import { pickList, pickId } from '@/utils/resp'

const tab = ref('group-buy')
const tabName = computed(() => ({ 'group-buy': '拼团', seckill: '秒杀', bargain: '砍价' }[tab.value]))
const list = ref([])
const loading = ref(false)
const dialog = ref(false)
const form = ref({})
const saving = ref(false)

async function load() {
  loading.value = true
  try {
    const r = await request.get(`/merchant/promotions/${tab.value}`)
    list.value = pickList(r)
  } finally { loading.value = false }
}

function openCreate() {
  form.value = {
    product_id: '', name: '',
    valid_hours: 24, group_size: 3, limit_per_user: 1,
    min_cut: 0.10, max_cut: 5.00, max_helpers: 20,
    starts_at: '', ends_at: '',
  }
  dialog.value = true
}

async function save(publish = false) {
  saving.value = true
  try {
    const r = await request.post(`/merchant/promotions/${tab.value}`, form.value)
    if (publish) {
      await request.post(`/merchant/promotions/${tab.value}/${pickId(r)}/publish`)
    }
    ElMessage.success(publish ? '已发布' : '已保存草稿')
    dialog.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
  finally { saving.value = false }
}
const saveAndPublish = () => save(true)

// 简化版表格组件
const PromotionTable = {
  props: ['list', 'loading', 'type'],
  emits: ['refresh', 'new'],
  setup(props, { emit }) {
    async function publish(row) {
      await request.post(`/merchant/promotions/${props.type}/${row.id}/publish`)
      ElMessage.success('已发布'); emit('refresh')
    }
    async function pause(row) {
      if (props.type === 'group-buy') await request.post(`/merchant/promotions/group-buy/${row.id}/pause`)
      ElMessage.success('已暂停'); emit('refresh')
    }
    return () => h('div', [
      h('div', { style: 'text-align: right; margin-bottom: 10px' }, [
        h(ElButton, { size: 'small', type: 'primary', onClick: () => emit('new') }, () => '+ 新建活动'),
      ]),
      h(ElTable, { data: props.list, stripe: true, loading: props.loading }, () => [
        h(ElTableColumn, { prop: 'id', label: 'ID', width: 60 }),
        h(ElTableColumn, { prop: 'name', label: '活动名称' }),
        h(ElTableColumn, { label: '商品', prop: 'product.name', 'show-overflow-tooltip': true }),
        h(ElTableColumn, { prop: 'status', label: '状态', width: 100 }),
        h(ElTableColumn, { label: '时间', width: 200 }, {
          default: ({ row }) => h('div', [
            h('div', { style: 'font-size: 12px' }, row.starts_at),
            h('div', { style: 'font-size: 12px; color: #999' }, '→ ' + row.ends_at),
          ]),
        }),
        h(ElTableColumn, { label: '操作', width: 200 }, {
          default: ({ row }) => h('div', [
            row.status === 'draft' && h(ElButton, { size: 'small', type: 'success', onClick: () => publish(row) }, () => '发布'),
            row.status === 'active' && props.type === 'group-buy' && h(ElButton, { size: 'small', type: 'warning', onClick: () => pause(row) }, () => '暂停'),
          ].filter(Boolean)),
        }),
      ]),
    ])
  },
}

onMounted(load)
</script>
<style scoped>
.promo-page { padding: 0; }
.card-header { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }
.promo-tabs :deep(.el-tabs__item) { font-size: 14px; }
.promo-tabs :deep(.el-tabs__item.is-active) { font-weight: 600; }
</style>
