<template>
  <div class="points-page">
    <!-- 统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="积分商品" :value="total" sub="累计上架" icon="Present" theme="purple" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="启用中" :value="enabledCount" sub="正在销售" icon="CircleCheck" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="累计兑换" :value="totalExchanged" sub="历史兑换数" icon="TrendCharts" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="缺货商品" :value="outOfStockCount" sub="需要补货" icon="Bell" theme="pink" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Present /></el-icon>
            积分商品管理
          </span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新增积分商品</el-button>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading">
        <el-table-column label="商品" min-width="280">
          <template #default="{ row }">
            <div class="cell-product">
              <el-image
                v-if="row.image"
                :src="row.image"
                fit="cover"
                class="prod-thumb"
              />
              <div v-else class="prod-thumb prod-thumb-empty">
                <el-icon><Present /></el-icon>
              </div>
              <div>
                <div class="prod-name">{{ row.name }}</div>
                <el-tag :type="typeTagType(row.type)" size="small" effect="light">
                  {{ typeText(row.type) }}
                </el-tag>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="所需积分" width="140" align="right">
          <template #default="{ row }">
            <div class="points-cell">
              <strong class="points-num">{{ row.points_required }}</strong>
              <span class="points-suffix">积分</span>
            </div>
            <div v-if="+row.cash_required > 0" class="text-muted">+ ¥{{ row.cash_required }}</div>
          </template>
        </el-table-column>
        <el-table-column label="库存 / 已兑" width="140" align="right">
          <template #default="{ row }">
            <div>
              <span :class="row.stock <= 0 ? 'text-down' : 'text-strong'">{{ row.stock }}</span>
              <span class="text-muted"> / {{ row.exchanged || 0 }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="per_user_limit" label="限兑" width="80" align="right">
          <template #default="{ row }">
            <span v-if="row.per_user_limit > 0">{{ row.per_user_limit }}</span>
            <span v-else class="text-muted">不限</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" @change="toggle(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="del(row)">下架</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无积分商品" />
        </template>
      </el-table>

      <el-pagination
        v-model:current-page="page"
        :total="total"
        :page-size="20"
        background
        layout="total, prev, pager, next"
        @current-change="load"
      />
    </el-card>

    <el-dialog
      v-model="dialog"
      :title="editing.id ? '编辑积分商品' : '新增积分商品'"
      width="720px"
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" :model="editing" :rules="rules" label-width="120px">
        <el-form-item label="商品名" prop="name">
          <el-input v-model="editing.name" placeholder="积分商品名称" />
        </el-form-item>
        <el-form-item label="主图 URL" prop="image">
          <el-input v-model="editing.image" placeholder="上传后填入 URL" />
          <el-image v-if="editing.image" :src="editing.image" fit="cover" class="form-preview" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="所需积分" prop="points_required">
              <el-input-number v-model="editing.points_required" :min="1" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="混合现金">
              <el-input-number v-model="editing.cash_required" :min="0" :precision="2" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="库存" prop="stock">
              <el-input-number v-model="editing.stock" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="限兑次数">
              <el-input-number v-model="editing.per_user_limit" :min="0" style="width: 100%" />
              <span class="text-muted" style="font-size: 12px; margin-left: 6px">0 = 不限</span>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="商品类型" prop="type">
          <el-radio-group v-model="editing.type">
            <el-radio label="physical">实物</el-radio>
            <el-radio label="coupon">优惠券</el-radio>
            <el-radio label="membership">会员卡</el-radio>
            <el-radio label="virtual">虚拟</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="editing.type === 'coupon'" label="优惠券模板 ID">
          <el-input-number v-model="editing.virtual_value.coupon_tpl_id" :min="1" />
        </el-form-item>
        <el-form-item v-if="editing.type === 'membership'" label="会员卡天数">
          <el-input-number v-model="editing.virtual_value.days" :min="1" />
        </el-form-item>
        <el-form-item label="活动期">
          <el-date-picker v-model="dateRange" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="editing.sort" :min="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Present, Plus } from '@element-plus/icons-vue';
import request from '@/utils/request';
import { pickList, pickTotal } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const dialog = ref(false);
const saving = ref(false);
const formRef = ref(null);
const dateRange = ref([]);
const editing = ref(defaultForm());

const rules = {
  name: [{ required: true, message: '请填商品名' }],
  image: [{ required: true, message: '请填主图 URL' }],
  points_required: [{ required: true, type: 'number', min: 1 }],
  stock: [{ required: true, type: 'number', min: 0 }],
  type: [{ required: true }],
};

const enabledCount = computed(() => list.value.filter(r => r.enabled).length);
const totalExchanged = computed(() => list.value.reduce((s, r) => s + Number(r.exchanged || 0), 0));
const outOfStockCount = computed(() => list.value.filter(r => Number(r.stock || 0) <= 0).length);

function defaultForm() {
  return {
    name: '', image: '', detail_images: [],
    points_required: 100, cash_required: 0,
    stock: 100, per_user_limit: 0,
    type: 'physical', virtual_value: {},
    enabled: true, sort: 0,
    starts_at: null, ends_at: null,
  };
}
function typeText(t) { return { physical: '实物', coupon: '优惠券', membership: '会员卡', virtual: '虚拟' }[t] || t; }
function typeTagType(t) {
  return { physical: 'primary', coupon: 'success', membership: 'warning', virtual: 'info' }[t] || '';
}

watch(dateRange, (v) => {
  editing.value.starts_at = v?.[0] || null;
  editing.value.ends_at = v?.[1] || null;
});

async function load() {
  loading.value = true;
  try {
    const r = await request.get('/admin/points-products', { params: { page: page.value } });
    list.value = pickList(r);
    total.value = pickTotal(r);
  } finally { loading.value = false; }
}

function openCreate() {
  editing.value = defaultForm();
  dateRange.value = [];
  dialog.value = true;
}
function openEdit(row) {
  editing.value = JSON.parse(JSON.stringify({
    ...row,
    detail_images: row.detail_images || [],
    virtual_value: row.virtual_value || {},
  }));
  dateRange.value = [row.starts_at, row.ends_at].filter(Boolean);
  dialog.value = true;
}

async function save() {
  try { await formRef.value.validate(); } catch { return; }
  saving.value = true;
  try {
    if (editing.value.id) {
      await request.put(`/admin/points-products/${editing.value.id}`, editing.value);
    } else {
      await request.post('/admin/points-products', editing.value);
    }
    ElMessage.success('保存成功');
    dialog.value = false;
    load();
  } catch (e) { ElMessage.error(e.message || '保存失败'); }
  finally { saving.value = false; }
}

async function toggle(row) {
  try { await request.put(`/admin/points-products/${row.id}`, { enabled: row.enabled }); }
  catch { row.enabled = !row.enabled; }
}
async function del(row) {
  try {
    await ElMessageBox.confirm(`确认下架 ${row.name}?`, '提示', { type: 'warning' });
    await request.delete(`/admin/points-products/${row.id}`);
    ElMessage.success('已下架');
    load();
  } catch {}
}

onMounted(load);
</script>

<style scoped>
.points-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cell-product { display: flex; gap: 12px; align-items: center; }
.prod-thumb {
  width: 56px; height: 56px;
  border-radius: 8px;
  background: #f5f7fa;
  flex-shrink: 0;
}
.prod-thumb-empty {
  display: flex; align-items: center; justify-content: center;
  color: #b3becc;
  font-size: 22px;
}
.prod-name { font-weight: 600; color: #1f2d3d; font-size: 14px; margin-bottom: 4px; }

.points-cell { display: flex; align-items: baseline; gap: 4px; justify-content: flex-end; }
.points-num { color: #e6a23c; font-size: 16px; }
.points-suffix { color: #8492a6; font-size: 12px; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { font-weight: 600; color: #1f2d3d; }
.text-down { color: #f56c6c; font-weight: 600; }

.form-preview {
  width: 80px; height: 80px;
  border-radius: 8px;
  margin-top: 8px;
  display: block;
}
</style>
