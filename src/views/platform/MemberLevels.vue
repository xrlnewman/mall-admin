<template>
  <div class="levels-page">
    <!-- 统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="等级总数" :value="list.length" sub="已配置等级" icon="Trophy" theme="purple" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="启用中" :value="enabledCount" sub="对会员生效" icon="CircleCheck" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="包邮等级" :value="freeShippingCount" sub="享受包邮" icon="Box" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="最高等级" :value="maxLevelText" sub="顶级会员" icon="Medal" theme="orange" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Trophy /></el-icon>
            会员等级体系
          </span>
          <div class="hd-actions">
            <el-button type="warning" :icon="Refresh" @click="recalcAll">重算全部会员等级</el-button>
            <el-button type="primary" :icon="Plus" @click="openCreate">新增等级</el-button>
          </div>
        </div>
      </template>

      <el-table :data="list" stripe>
        <el-table-column label="级别" width="80" align="center">
          <template #default="{ row }">
            <span class="level-badge" :class="levelBadgeClass(row.level)">V{{ row.level }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="code" label="编码" width="100" />
        <el-table-column label="等级名称" min-width="160">
          <template #default="{ row }">
            <span class="text-strong">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="所需成长值" width="140" align="right">
          <template #default="{ row }">
            <span class="text-strong">{{ Number(row.growth_required || 0).toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column label="折扣" width="100" align="right">
          <template #default="{ row }">
            <el-tag v-if="row.discount < 1" type="danger" effect="light" size="small">
              {{ (row.discount * 10).toFixed(1) }}折
            </el-tag>
            <span v-else class="text-muted">无</span>
          </template>
        </el-table-column>
        <el-table-column label="免邮" width="80" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.free_shipping" type="success" effect="light" size="small">是</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="权益" min-width="200">
          <template #default="{ row }">
            <el-tag
              v-for="p in (row.perks || [])"
              :key="p"
              size="small"
              effect="plain"
              style="margin-right: 4px; margin-bottom: 2px"
            >
              {{ p }}
            </el-tag>
            <span v-if="!row.perks?.length" class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="80">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" @change="toggle(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无等级" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" :title="editing.id ? '编辑等级' : '新增等级'" width="620px" :close-on-click-modal="false">
      <el-form :model="editing" label-width="110px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="编码">
              <el-input v-model="editing.code" :disabled="!!editing.id" placeholder="V1 / V2 / V3 ..." />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称">
              <el-input v-model="editing.name" placeholder="如 普通会员 / 银卡 / 金卡" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="级别">
              <el-input-number v-model="editing.level" :min="1" :max="99" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所需成长值">
              <el-input-number v-model="editing.growth_required" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="折扣">
          <el-input-number v-model="editing.discount" :min="0.5" :max="1" :step="0.01" :precision="3" />
          <span class="text-muted" style="margin-left: 8px">1 = 无折扣，0.8 = 8折</span>
        </el-form-item>
        <el-form-item label="免邮">
          <el-switch v-model="editing.free_shipping" />
        </el-form-item>
        <el-form-item label="权益">
          <el-input v-model="perksText" type="textarea" :rows="3" placeholder="每行一条权益描述" />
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
import { ref, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Trophy, Plus, Refresh } from '@element-plus/icons-vue';
import request from '@/utils/request';
import { pickList } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const dialog = ref(false);
const editing = ref({});
const saving = ref(false);

const perksText = computed({
  get: () => (editing.value.perks || []).join('\n'),
  set: (v) => editing.value.perks = v.split('\n').map(s => s.trim()).filter(Boolean),
});

const enabledCount = computed(() => list.value.filter(r => r.enabled).length);
const freeShippingCount = computed(() => list.value.filter(r => r.free_shipping).length);
const maxLevelText = computed(() => {
  if (!list.value.length) return '-';
  const top = list.value.reduce((m, r) => r.level > (m?.level || 0) ? r : m, null);
  return top?.name || '-';
});

function levelBadgeClass(l) {
  if (!l) return 'lvl-1';
  if (l >= 5) return 'lvl-5';
  if (l >= 3) return 'lvl-3';
  if (l >= 2) return 'lvl-2';
  return 'lvl-1';
}

async function load() {
  const r = await request.get('/admin/member-levels');
  list.value = pickList(r);
}

function openCreate() {
  editing.value = {
    code: '', name: '',
    level: list.value.length + 1,
    growth_required: 0,
    discount: 1,
    free_shipping: false,
    perks: [],
    enabled: true,
  };
  dialog.value = true;
}
function openEdit(row) {
  editing.value = { ...row, perks: row.perks || [] };
  dialog.value = true;
}

async function save() {
  saving.value = true;
  try {
    if (editing.value.id) {
      await request.put(`/admin/member-levels/${editing.value.id}`, editing.value);
    } else {
      await request.post('/admin/member-levels', editing.value);
    }
    ElMessage.success('保存成功');
    dialog.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); }
  finally { saving.value = false; }
}
async function toggle(row) {
  await request.put(`/admin/member-levels/${row.id}`, { enabled: row.enabled });
  ElMessage.success(row.enabled ? '已启用' : '已禁用');
}
async function del(row) {
  await ElMessageBox.confirm(`确定删除 ${row.name}?`, '提示', { type: 'warning' });
  await request.delete(`/admin/member-levels/${row.id}`);
  ElMessage.success('已删除');
  load();
}
async function recalcAll() {
  await ElMessageBox.confirm('将根据所有用户的成长值重算等级，可能耗时较久。继续？', '确认', { type: 'warning' });
  await request.post('/admin/member-levels/recalc');
  ElMessage.success('已开始后台重算');
}
onMounted(load);
</script>

<style scoped>
.levels-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 8px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.level-badge {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 6px;
  font-weight: 700;
  font-size: 12px;
  color: #fff;
  letter-spacing: 0.5px;
}
.level-badge.lvl-1 { background: linear-gradient(135deg, #909399, #b1b3b8); }
.level-badge.lvl-2 { background: linear-gradient(135deg, #67c23a, #95d475); }
.level-badge.lvl-3 { background: linear-gradient(135deg, #409eff, #60a5fa); }
.level-badge.lvl-5 { background: linear-gradient(135deg, #e6a23c, #f8b96d); }

.text-muted { color: #8492a6; font-size: 12px; }
.text-strong { font-weight: 600; color: #1f2d3d; }
</style>
