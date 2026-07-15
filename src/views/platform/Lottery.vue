<template>
  <div class="lottery-page">
    <!-- 统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="抽奖活动" :value="list.length" sub="已配置活动" icon="Trophy" theme="purple" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="进行中" :value="countByStatus('active')" sub="正在抽奖" icon="CircleCheck" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="草稿" :value="countByStatus('draft')" sub="未发布" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已结束" :value="countByStatus('ended')" sub="历史活动" icon="Document" theme="blue" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Trophy /></el-icon>
            抽奖活动管理
          </span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新建抽奖</el-button>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading">
        <el-table-column prop="id" label="ID" width="70" align="center" />
        <el-table-column label="活动名" min-width="200">
          <template #default="{ row }">
            <span class="text-strong">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="抽奖形式" width="100">
          <template #default="{ row }">
            <el-tag effect="plain" size="small">
              {{ ({ turntable: '转盘', box: '盲盒', card: '翻牌' })[row.type] || row.type }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="消耗积分" width="120" align="right">
          <template #default="{ row }">
            <span class="points-num">{{ row.cost_points }}</span>
            <span class="text-muted"> 积分/次</span>
          </template>
        </el-table-column>
        <el-table-column label="奖品数" width="90" align="center">
          <template #default="{ row }">
            <el-tag effect="light" size="small" type="info">{{ (row.prizes || []).length }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="活动期" width="200">
          <template #default="{ row }">
            <div class="text-muted" style="font-size: 12px">{{ row.starts_at || '-' }}</div>
            <div class="text-muted" style="font-size: 12px">→ {{ row.ends_at || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" effect="light" size="small">
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 'draft'" link type="success" size="small" @click="publish(row)">发布</el-button>
            <el-button link type="info" size="small" @click="showRecords(row)">中奖记录</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无抽奖活动" />
        </template>
      </el-table>
    </el-card>

    <!-- 活动配置 -->
    <el-dialog
      v-model="dialog"
      :title="editing.id ? '编辑抽奖' : '新建抽奖'"
      width="900px"
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" :model="editing" :rules="rules" label-width="120px">
        <el-form-item label="活动名称" prop="name">
          <el-input v-model="editing.name" placeholder="如 双 11 转盘抽奖" />
        </el-form-item>
        <el-form-item label="抽奖形式">
          <el-radio-group v-model="editing.type">
            <el-radio label="turntable">转盘</el-radio>
            <el-radio label="box">盲盒</el-radio>
            <el-radio label="card">翻牌</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="每次消耗积分" prop="cost_points">
              <el-input-number v-model="editing.cost_points" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="每人限次">
              <el-input-number v-model="editing.per_user_limit" :min="0" style="width: 100%" />
              <span class="text-muted" style="font-size: 12px; margin-left: 6px">0 = 不限</span>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="活动期" prop="dateRange">
          <el-date-picker v-model="dateRange" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>

        <el-divider>奖品设置（概率合计需 = 1.00）</el-divider>

        <div class="prize-table">
          <div class="prize-row prize-row-head">
            <span style="width: 160px">奖品名</span>
            <span style="width: 120px">类型</span>
            <span style="width: 140px">数值/ID</span>
            <span style="width: 140px">中奖概率</span>
            <span style="width: 50px"></span>
          </div>
          <div v-for="(p, idx) in editing.prizes" :key="idx" class="prize-row">
            <el-input v-model="p.name" placeholder="奖品名" style="width: 160px" />
            <el-select v-model="p.type" style="width: 120px">
              <el-option label="积分" value="points" />
              <el-option label="优惠券" value="coupon" />
              <el-option label="余额" value="balance" />
              <el-option label="实物" value="product" />
              <el-option label="未中奖" value="empty" />
            </el-select>
            <el-input v-model="p.value" placeholder="数值/ID" style="width: 140px" />
            <el-input-number
              v-model="p.prob"
              :min="0" :max="1" :step="0.01" :precision="4"
              style="width: 140px"
              :controls="false"
            />
            <el-button type="danger" size="small" :icon="Delete" circle @click="editing.prizes.splice(idx, 1)" />
          </div>
          <el-button @click="addPrize" size="small" type="primary" plain :icon="Plus" style="margin-top: 8px">
            添加奖品
          </el-button>
        </div>

        <div class="prob-sum" :class="{ valid: probValid }">
          <el-icon v-if="probValid"><CircleCheck /></el-icon>
          <el-icon v-else><Warning /></el-icon>
          概率合计：<strong>{{ probSum.toFixed(4) }}</strong>
          {{ probValid ? ' （已校验）' : ' （需等于 1.0000）' }}
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!probValid" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 中奖记录 -->
    <el-drawer v-model="recordsDialog" :title="`${recordsActivity?.name || ''} - 中奖记录`" size="50%">
      <el-table :data="records" stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="用户" width="160">
          <template #default="{ row }">{{ row.user?.nickname || `#${row.mall_user_id}` }}</template>
        </el-table-column>
        <el-table-column prop="prize_name" label="奖品" />
        <el-table-column prop="prize_type" label="类型" width="100" />
        <el-table-column prop="claim_status" label="状态" width="100" />
        <el-table-column prop="created_at" label="时间" width="170" />
        <template #empty>
          <el-empty description="暂无记录" />
        </template>
      </el-table>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Trophy, Delete, Plus, CircleCheck, Warning } from '@element-plus/icons-vue';
import request from '@/utils/request';
import { pickList } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const dialog = ref(false);
const editing = ref(defaultForm());
const dateRange = ref([]);
const formRef = ref(null);
const saving = ref(false);
const recordsDialog = ref(false);
const recordsActivity = ref(null);
const records = ref([]);

const probSum = computed(() => editing.value.prizes.reduce((s, p) => s + (+p.prob || 0), 0));
const probValid = computed(() => Math.abs(probSum.value - 1) < 0.001);

const rules = {
  name: [{ required: true, message: '请填活动名' }],
  cost_points: [{ required: true, type: 'number' }],
  dateRange: [{
    validator: (_, v, cb) => dateRange.value?.length === 2 ? cb() : cb(new Error('选活动期')),
    trigger: 'change',
  }],
};

function countByStatus(s) { return list.value.filter(r => r.status === s).length; }
function statusText(s) {
  return { draft: '草稿', active: '进行中', paused: '已暂停', ended: '已结束' }[s] || s;
}
function statusTagType(s) {
  return { draft: 'info', active: 'success', paused: 'warning', ended: '' }[s] || '';
}

function defaultForm() {
  return {
    name: '', type: 'turntable', cost_points: 100, per_user_limit: 0,
    starts_at: null, ends_at: null,
    prizes: [
      { name: '谢谢参与', type: 'empty', value: '', prob: 0.7 },
      { name: '10 积分', type: 'points', value: 10, prob: 0.2 },
      { name: '50 积分', type: 'points', value: 50, prob: 0.08 },
      { name: '1 元余额', type: 'balance', value: 1, prob: 0.02 },
    ],
  };
}

watch(dateRange, (v) => {
  editing.value.starts_at = v?.[0] || null;
  editing.value.ends_at = v?.[1] || null;
});

async function load() {
  loading.value = true;
  try {
    const r = await request.get('/admin/lottery-activities');
    list.value = pickList(r);
  } finally { loading.value = false; }
}

function openCreate() {
  editing.value = defaultForm();
  dateRange.value = [];
  dialog.value = true;
}
function openEdit(row) {
  editing.value = JSON.parse(JSON.stringify({ ...row, prizes: row.prizes || [] }));
  dateRange.value = [row.starts_at, row.ends_at].filter(Boolean);
  dialog.value = true;
}
function addPrize() {
  editing.value.prizes.push({ name: '', type: 'points', value: '', prob: 0 });
}
async function save() {
  try { await formRef.value.validate(); } catch { return; }
  saving.value = true;
  try {
    if (editing.value.id) {
      await request.put(`/admin/lottery-activities/${editing.value.id}`, editing.value);
    } else {
      await request.post('/admin/lottery-activities', editing.value);
    }
    ElMessage.success('保存成功');
    dialog.value = false;
    load();
  } catch (e) { ElMessage.error(e.message || '保存失败'); }
  finally { saving.value = false; }
}
async function publish(row) {
  await ElMessageBox.confirm(`发布抽奖活动「${row.name}」？发布后用户立即可见。`, '确认', { type: 'warning' });
  await request.post(`/admin/lottery-activities/${row.id}/publish`);
  ElMessage.success('已发布');
  load();
}
async function showRecords(row) {
  recordsActivity.value = row;
  recordsDialog.value = true;
  const r = await request.get(`/admin/lottery-activities/${row.id}/records`);
  records.value = pickList(r);
}

onMounted(load);
</script>

<style scoped>
.lottery-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.points-num { color: #e6a23c; font-weight: 700; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { font-weight: 600; color: #1f2d3d; }

.prize-table { background: #fafbfc; border-radius: 8px; padding: 12px 14px; }
.prize-row {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}
.prize-row-head {
  margin-bottom: 6px;
  color: #8492a6;
  font-size: 12px;
  font-weight: 600;
}
.prize-row-head span { padding: 0 4px; }

.prob-sum {
  margin-top: 16px;
  padding: 12px 16px;
  background: #fef0f0;
  color: #f56c6c;
  border-radius: 8px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
}
.prob-sum.valid { background: #f0f9ff; color: #67c23a; }
</style>
