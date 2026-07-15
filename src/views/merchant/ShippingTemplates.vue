<template>
  <div class="ship-tpl-page">
    <!-- 统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="模板总数" :value="list.length" sub="已配置模板" icon="Document" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="包邮模板" :value="freeCount" sub="全场包邮" icon="CircleCheck" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="按件计费" :value="countByType('piece')" sub="按件数收费" icon="Goods" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="默认模板" :value="defaultCount" sub="新商品默认用" icon="Trophy" theme="purple" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Document /></el-icon>
            运费模板
          </span>
          <el-button type="primary" :icon="Plus" @click="openCreate">新增模板</el-button>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading">
        <el-table-column label="模板名称" min-width="180">
          <template #default="{ row }">
            <div class="cell-tpl">
              <span class="tpl-name">{{ row.name }}</span>
              <el-tag v-if="row.is_default" type="warning" size="small" effect="light">默认</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="计费方式" width="120">
          <template #default="{ row }">
            <el-tag effect="plain" size="small">{{ chargeTypeText(row.charge_type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="包邮" width="100">
          <template #default="{ row }">
            <el-tag v-if="row.free_shipping" type="success" effect="light" size="small">全场包邮</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="计费规则" min-width="200">
          <template #default="{ row }">
            <span class="text-muted">{{ (row.rules || []).length }} 条规则</span>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">
            <span class="text-muted">{{ row.updated_at || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="!row.is_default" link type="warning" size="small" @click="setDefault(row)">设为默认</el-button>
            <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无运费模板" />
        </template>
      </el-table>

      <el-pagination
        v-if="total > pageSize"
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        background
        @current-change="load"
      />
    </el-card>

    <!-- 新建/编辑 dialog -->
    <el-dialog
      v-model="dialog"
      :title="editing.id ? '编辑运费模板' : '新增运费模板'"
      width="720px"
      :close-on-click-modal="false"
    >
      <el-form :model="editing" label-width="110px">
        <el-form-item label="模板名称">
          <el-input v-model="editing.name" placeholder="如 全国包邮 / 偏远地区不发 等" />
        </el-form-item>
        <el-form-item label="计费方式">
          <el-radio-group v-model="editing.charge_type">
            <el-radio label="piece">按件</el-radio>
            <el-radio label="weight">按重量(kg)</el-radio>
            <el-radio label="volume">按体积(m³)</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="是否包邮">
          <el-switch v-model="editing.free_shipping" />
          <span class="text-muted" style="margin-left: 12px">开启后整个模板视为全场包邮，下方规则不生效</span>
        </el-form-item>
        <el-form-item label="设为默认">
          <el-switch v-model="editing.is_default" />
        </el-form-item>

        <template v-if="!editing.free_shipping">
          <el-divider>计费规则</el-divider>
          <div v-for="(rule, idx) in editing.rules" :key="idx" class="rule-row">
            <div class="rule-head">
              <span class="rule-idx">规则 #{{ idx + 1 }}</span>
              <el-button
                v-if="editing.rules.length > 1"
                type="danger" size="small" :icon="Delete" circle
                @click="editing.rules.splice(idx, 1)"
              />
            </div>
            <el-row :gutter="10">
              <el-col :span="24">
                <el-form-item label="适用地区">
                  <el-input
                    v-model="ruleRegionText[idx]"
                    placeholder="省份编码逗号分隔，留空=不限"
                    @change="syncRegion(idx)"
                  />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="首件/重量/体积">
                  <el-input-number v-model="rule.first_unit" :min="1" :precision="2" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="首费">
                  <el-input-number v-model="rule.first_fee" :min="0" :precision="2" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="续件/重量/体积">
                  <el-input-number v-model="rule.extra_unit" :min="1" :precision="2" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="续费">
                  <el-input-number v-model="rule.extra_fee" :min="0" :precision="2" style="width: 100%" />
                </el-form-item>
              </el-col>
            </el-row>
          </div>
          <el-button type="primary" plain :icon="Plus" @click="addRule">添加规则</el-button>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Document, Plus, Delete } from '@element-plus/icons-vue';
import request from '@/utils/request';
import { pickList, pickTotal } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(false);

const dialog = ref(false);
const saving = ref(false);
const editing = ref(defaultForm());
const ruleRegionText = reactive({});

function defaultForm() {
  return {
    name: '',
    charge_type: 'piece',
    free_shipping: false,
    is_default: false,
    rules: [
      { region: [], first_unit: 1, first_fee: 10, extra_unit: 1, extra_fee: 5 },
    ],
    free_rules: [],
  };
}

const freeCount = computed(() => list.value.filter(r => r.free_shipping).length);
const defaultCount = computed(() => list.value.filter(r => r.is_default).length);
function countByType(t) { return list.value.filter(r => r.charge_type === t).length; }
function chargeTypeText(t) {
  return { piece: '按件', weight: '按重量', volume: '按体积' }[t] || t || '-';
}

async function load() {
  loading.value = true;
  try {
    const r = await request.get('/merchant/shipping-templates', { params: { page: page.value } });
    list.value = pickList(r);
    total.value = pickTotal(r, list.value.length);
  } finally { loading.value = false; }
}

function openCreate() {
  editing.value = defaultForm();
  syncAllRegionText();
  dialog.value = true;
}
function openEdit(row) {
  editing.value = JSON.parse(JSON.stringify({
    ...row,
    rules: (row.rules || [{ region: [], first_unit: 1, first_fee: 10, extra_unit: 1, extra_fee: 5 }]),
  }));
  syncAllRegionText();
  dialog.value = true;
}
function syncAllRegionText() {
  editing.value.rules.forEach((r, i) => {
    ruleRegionText[i] = (r.region || []).join(',');
  });
}
function syncRegion(idx) {
  const txt = ruleRegionText[idx] || '';
  editing.value.rules[idx].region = txt.split(',').map(s => s.trim()).filter(Boolean);
}
function addRule() {
  editing.value.rules.push({ region: [], first_unit: 1, first_fee: 10, extra_unit: 1, extra_fee: 5 });
  ruleRegionText[editing.value.rules.length - 1] = '';
}

async function save() {
  // 同步所有 region
  editing.value.rules.forEach((_, i) => syncRegion(i));
  saving.value = true;
  try {
    if (editing.value.id) {
      await request.put(`/merchant/shipping-templates/${editing.value.id}`, editing.value);
    } else {
      await request.post('/merchant/shipping-templates', editing.value);
    }
    ElMessage.success('保存成功');
    dialog.value = false;
    load();
  } catch (e) { ElMessage.error(e.message || '保存失败'); }
  finally { saving.value = false; }
}

async function setDefault(row) {
  await request.put(`/merchant/shipping-templates/${row.id}`, { ...row, is_default: true });
  ElMessage.success('已设为默认');
  load();
}

async function del(row) {
  await ElMessageBox.confirm(`删除模板 ${row.name}?`, '提示', { type: 'warning' });
  await request.delete(`/merchant/shipping-templates/${row.id}`);
  ElMessage.success('已删除');
  load();
}

onMounted(load);
</script>

<style scoped>
.ship-tpl-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cell-tpl { display: flex; gap: 8px; align-items: center; }
.tpl-name { font-weight: 600; color: #1f2d3d; }
.text-muted { color: #8492a6; font-size: 12px; }

.rule-row {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 12px;
  background: #fafbfc;
}
.rule-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.rule-idx { font-weight: 600; color: #409eff; font-size: 13px; }
</style>
