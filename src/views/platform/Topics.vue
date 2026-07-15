<template>
  <div class="topics-page">
    <!-- 列表视图 -->
    <template v-if="!editingId">
      <el-row :gutter="16" class="stat-row">
        <el-col :xs="12" :sm="6">
          <StatCard label="专题总数" :value="list.length" sub="已配置专题" icon="Document" theme="blue" />
        </el-col>
        <el-col :xs="12" :sm="6">
          <StatCard label="已发布" :value="countByStatus('published')" sub="对外可见" icon="CircleCheck" theme="green" />
        </el-col>
        <el-col :xs="12" :sm="6">
          <StatCard label="草稿" :value="countByStatus('draft')" sub="未发布" icon="Tickets" theme="orange" />
        </el-col>
        <el-col :xs="12" :sm="6">
          <StatCard label="已归档" :value="countByStatus('archived')" sub="历史专题" icon="Box" theme="purple" />
        </el-col>
      </el-row>

      <el-card shadow="never">
        <template #header>
          <div class="hd">
            <span class="card-title">
              <el-icon><Reading /></el-icon>
              专题 / 活动落地页
            </span>
            <el-button type="primary" :icon="Plus" @click="openCreate">新建专题</el-button>
          </div>
        </template>

        <el-table :data="list" stripe v-loading="loading">
          <el-table-column prop="id" label="ID" width="70" align="center" />
          <el-table-column label="封面" width="100">
            <template #default="{ row }">
              <el-image v-if="row.cover" :src="row.cover" fit="cover" class="cover-thumb" />
              <div v-else class="cover-thumb cover-thumb-empty">
                <el-icon><Reading /></el-icon>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="标题" min-width="220">
            <template #default="{ row }">
              <div class="text-strong">{{ row.title }}</div>
              <div class="text-muted">{{ row.description || '-' }}</div>
            </template>
          </el-table-column>
          <el-table-column label="短链 slug" width="180">
            <template #default="{ row }">
              <code class="slug-code">{{ row.slug }}</code>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="statusTagType(row.status)" effect="light" size="small">
                {{ statusText(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="活动期" width="200">
            <template #default="{ row }">
              <div v-if="row.starts_at" class="text-muted" style="font-size: 12px">{{ fmt(row.starts_at) }}</div>
              <div v-if="row.ends_at" class="text-muted" style="font-size: 12px">→ {{ fmt(row.ends_at) }}</div>
              <span v-if="!row.starts_at && !row.ends_at" class="text-muted">长期有效</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="260" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="row.status === 'draft'" link type="success" size="small" @click="publish(row)">发布</el-button>
              <el-button link type="info" size="small" @click="preview(row)">预览</el-button>
              <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无专题" />
          </template>
        </el-table>
      </el-card>
    </template>

    <!-- 编辑器 -->
    <el-card v-else shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-button :icon="ArrowLeft" link @click="exitEdit">返回列表</el-button>
            <span style="margin-left: 8px">{{ editing.id ? '编辑专题' : '新建专题' }}</span>
          </span>
          <div class="hd-actions">
            <el-button @click="save(false)">保存草稿</el-button>
            <el-button type="success" @click="save(true)">保存并发布</el-button>
          </div>
        </div>
      </template>
      <el-form :model="editing" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="标题"><el-input v-model="editing.title" placeholder="专题标题" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="短链 slug">
              <el-input v-model="editing.slug" placeholder="为空自动生成" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="封面 URL">
          <el-input v-model="editing.cover" placeholder="https://..." />
          <el-image v-if="editing.cover" :src="editing.cover" fit="cover" class="form-preview" />
        </el-form-item>
        <el-form-item label="简介"><el-input v-model="editing.description" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="活动期">
          <el-date-picker v-model="dateRange" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
      </el-form>

      <el-divider>页面组件</el-divider>

      <div class="blocks">
        <div v-for="(block, idx) in editing.blocks" :key="idx" class="block-item">
          <div class="block-header">
            <el-select v-model="block.type" size="small" style="width: 160px">
              <el-option v-for="t in BLOCK_TYPES" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
            <span class="block-order">#{{ idx + 1 }}</span>
            <div class="block-actions">
              <el-button size="small" :icon="ArrowUp" :disabled="idx === 0" @click="moveBlock(idx, -1)" />
              <el-button size="small" :icon="ArrowDown" :disabled="idx === editing.blocks.length - 1" @click="moveBlock(idx, 1)" />
              <el-button size="small" type="danger" :icon="Delete" @click="editing.blocks.splice(idx, 1)" />
            </div>
          </div>
          <div class="block-body">
            <component :is="propsEditor(block.type)" v-model="block.props" />
          </div>
        </div>
        <el-empty v-if="!editing.blocks.length" description="暂无组件" :image-size="80" />
      </div>
      <el-button :icon="Plus" type="primary" plain @click="addBlock">添加组件</el-button>
    </el-card>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, h } from 'vue';
import { ElMessage, ElMessageBox, ElInput, ElDatePicker } from 'element-plus';
import dayjs from 'dayjs';
import { ArrowLeft, ArrowUp, ArrowDown, Delete, Plus, Reading } from '@element-plus/icons-vue';
import request from '@/utils/request';
import { pickList, pickId } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

const fmt = (t) => (t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '');

const BLOCK_TYPES = [
  { value: 'banner', label: '轮播图' },
  { value: 'text', label: '文字段落' },
  { value: 'image', label: '单图' },
  { value: 'product_list', label: '商品列表' },
  { value: 'product_grid', label: '商品网格' },
  { value: 'group_buy', label: '拼团专区' },
  { value: 'seckill', label: '秒杀专区' },
  { value: 'coupon', label: '优惠券组' },
  { value: 'countdown', label: '倒计时' },
  { value: 'divider', label: '分隔符' },
];

const list = ref([]);
const loading = ref(false);
const editingId = ref(null);
const editing = ref(defaultForm());
const dateRange = ref([]);

function defaultForm() {
  return {
    title: '', slug: '', cover: '', description: '',
    blocks: [],
    starts_at: null, ends_at: null,
  };
}
function countByStatus(s) { return list.value.filter(r => r.status === s).length; }
function statusText(s) { return ({ draft: '草稿', published: '已发布', archived: '已归档' })[s] || s; }
function statusTagType(s) { return ({ draft: 'info', published: 'success', archived: 'warning' })[s] || ''; }

watch(dateRange, (v) => {
  editing.value.starts_at = v?.[0] || null;
  editing.value.ends_at = v?.[1] || null;
});

async function load() {
  loading.value = true;
  try {
    const r = await request.get('/admin/topics');
    list.value = pickList(r);
  } finally { loading.value = false; }
}

function openCreate() { editing.value = defaultForm(); dateRange.value = []; editingId.value = 'new'; }
async function openEdit(row) {
  const r = await request.get(`/admin/topics/${row.id}`);
  const d = r?.data && typeof r.data === 'object' && !Array.isArray(r.data) ? r.data : r;
  editing.value = JSON.parse(JSON.stringify({ ...d, blocks: d.blocks || [] }));
  dateRange.value = [d.starts_at, d.ends_at].filter(Boolean);
  editingId.value = row.id;
}
function exitEdit() { editingId.value = null; load(); }

function addBlock() {
  editing.value.blocks.push({ type: 'text', props: { text: '' } });
}
function moveBlock(idx, dir) {
  const target = idx + dir;
  if (target < 0 || target >= editing.value.blocks.length) return;
  const arr = editing.value.blocks;
  [arr[idx], arr[target]] = [arr[target], arr[idx]];
}

async function save(publish = false) {
  try {
    if (editing.value.id) {
      await request.put(`/admin/topics/${editing.value.id}`, editing.value);
    } else {
      const r = await request.post('/admin/topics', editing.value);
      editing.value.id = pickId(r);
    }
    if (publish) await request.post(`/admin/topics/${editing.value.id}/publish`);
    ElMessage.success(publish ? '已发布' : '已保存草稿');
    exitEdit();
  } catch (e) { ElMessage.error(e.message || '保存失败'); }
}
async function publish(row) {
  await request.post(`/admin/topics/${row.id}/publish`);
  ElMessage.success('已发布');
  load();
}
function preview(row) {
  const url = `/topic/${row.slug}`;
  ElMessageBox.alert(`预览链接：${url}\n\n请复制此链接到 mall-h5 前端打开。`, '预览', { type: 'info' });
}
async function del(row) {
  await ElMessageBox.confirm(`删除「${row.title}」？`, '提示', { type: 'warning' });
  await request.delete(`/admin/topics/${row.id}`);
  ElMessage.success('已删除');
  load();
}

function propsEditor(type) {
  return {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    setup(p, { emit }) {
      const update = (k, v) => emit('update:modelValue', { ...p.modelValue, [k]: v });
      return () => {
        const val = p.modelValue || {};
        if (type === 'banner') {
          return h('div', null, [
            h('div', { style: 'font-size:12px;color:#8492a6;margin-bottom:6px' }, '轮播图：填 JSON 数组 [{image, link}]'),
            h(ElInput, {
              modelValue: JSON.stringify(val.items || [], null, 2),
              'onUpdate:modelValue': (v) => { try { update('items', JSON.parse(v)); } catch {} },
              type: 'textarea', rows: 5,
            }),
          ]);
        }
        if (type === 'text') {
          return h(ElInput, {
            modelValue: val.text || '', 'onUpdate:modelValue': (v) => update('text', v),
            type: 'textarea', rows: 3, placeholder: '文字内容',
          });
        }
        if (type === 'image') {
          return h(ElInput, {
            modelValue: val.src || '', 'onUpdate:modelValue': (v) => update('src', v),
            placeholder: '图片 URL',
          });
        }
        if (type === 'product_list' || type === 'product_grid') {
          return h('div', null, [
            h(ElInput, {
              modelValue: val.title || '', 'onUpdate:modelValue': (v) => update('title', v),
              placeholder: '标题', style: 'margin-bottom:6px',
            }),
            h(ElInput, {
              modelValue: (val.product_ids || []).join(','),
              'onUpdate:modelValue': (v) => update('product_ids', v.split(',').map(x => +x.trim()).filter(Boolean)),
              placeholder: '商品 ID 列表，逗号分隔',
            }),
          ]);
        }
        if (type === 'group_buy' || type === 'seckill') {
          return h(ElInput, {
            modelValue: val.title || '', 'onUpdate:modelValue': (v) => update('title', v),
            placeholder: '标题，活动数据自动取',
          });
        }
        if (type === 'coupon') {
          return h(ElInput, {
            modelValue: (val.coupon_ids || []).join(','),
            'onUpdate:modelValue': (v) => update('coupon_ids', v.split(',').map(x => +x.trim()).filter(Boolean)),
            placeholder: '优惠券 ID 列表',
          });
        }
        if (type === 'countdown') {
          return h(ElDatePicker, {
            modelValue: val.end_at, 'onUpdate:modelValue': (v) => update('end_at', v),
            type: 'datetime', valueFormat: 'YYYY-MM-DD HH:mm:ss',
            placeholder: '倒计时结束时间',
          });
        }
        return h('div', { style: 'color:#8492a6;font-size:12px' }, '此组件无配置');
      };
    },
  };
}

onMounted(load);
</script>

<style scoped>
.topics-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 8px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cover-thumb {
  width: 64px; height: 64px;
  border-radius: 6px;
  background: #f5f7fa;
}
.cover-thumb-empty {
  display: flex; align-items: center; justify-content: center;
  color: #b3becc;
  font-size: 22px;
}

.slug-code {
  background: #f5f7fa;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: #409eff;
  font-family: 'Consolas', monospace;
}

.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }
.text-strong { font-weight: 600; color: #1f2d3d; }

.form-preview {
  width: 120px; height: 80px;
  border-radius: 6px;
  margin-top: 8px;
  display: block;
}

.blocks { margin-bottom: 16px; }
.block-item {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 14px 16px;
  margin-bottom: 12px;
  background: #fafbfc;
}
.block-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.block-order {
  color: #8492a6;
  font-size: 12px;
  flex: 1;
}
.block-actions { display: flex; gap: 6px; }
.block-body { padding-left: 4px; }
</style>
