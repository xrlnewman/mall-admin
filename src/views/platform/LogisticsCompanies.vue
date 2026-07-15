<template>
  <div class="logistics-page">
    <!-- 统计 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="物流公司" :value="total" sub="共配置" icon="Document" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="启用中" :value="enabledCount" sub="可用快递" icon="CircleCheck" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已禁用" :value="list.length - enabledCount" sub="临时停用" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已选中" :value="selected.length" sub="待批量操作" icon="Trophy" theme="purple" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Van /></el-icon>
            物流公司管理
          </span>
          <div class="hd-actions">
            <el-input
              v-model="keyword"
              placeholder="搜索 名称 / 代码"
              clearable
              :prefix-icon="Search"
              style="width: 240px"
              @change="load"
            />
            <el-button type="primary" :icon="Plus" @click="openCreate">新增</el-button>
          </div>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading" @selection-change="selected = $event">
        <el-table-column type="selection" width="50" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column label="物流公司" min-width="220">
          <template #default="{ row }">
            <div class="cell-company">
              <el-image v-if="row.icon" :src="row.icon" fit="cover" class="company-logo" />
              <div v-else class="company-logo company-logo-empty">{{ (row.name || row.code || 'L').charAt(0) }}</div>
              <div>
                <div class="company-name">{{ row.name }}</div>
                <div class="text-muted">代码：{{ row.code }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="客服电话" width="160" />
        <el-table-column label="轨迹 URL" min-width="240">
          <template #default="{ row }">
            <span class="text-muted" style="font-size: 12px">{{ row.track_url_pattern || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="100">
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
          <el-empty description="暂无物流公司" />
        </template>
      </el-table>

      <div v-if="selected.length" class="batch-bar">
        已选 <strong>{{ selected.length }}</strong> 项
        <el-button size="small" type="success" @click="batch(true)">批量启用</el-button>
        <el-button size="small" type="warning" @click="batch(false)">批量禁用</el-button>
      </div>

      <el-pagination
        v-model:current-page="page"
        :total="total"
        :page-size="50"
        background
        layout="total, prev, pager, next"
        @current-change="load"
      />
    </el-card>

    <el-dialog v-model="dialog" :title="editing.id ? '编辑物流公司' : '新增物流公司'" width="520px" :close-on-click-modal="false">
      <el-form :model="editing" label-width="120px">
        <el-form-item label="代码">
          <el-input v-model="editing.code" :disabled="!!editing.id" placeholder="SF / YTO / STO ..." />
        </el-form-item>
        <el-form-item label="名称">
          <el-input v-model="editing.name" placeholder="如 顺丰速运" />
        </el-form-item>
        <el-form-item label="客服电话">
          <el-input v-model="editing.phone" placeholder="如 95338" />
        </el-form-item>
        <el-form-item label="图标 URL">
          <el-input v-model="editing.icon" placeholder="https://..." />
        </el-form-item>
        <el-form-item label="轨迹 URL 模板">
          <el-input v-model="editing.track_url_pattern" placeholder="https://.../{trackNo}" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="editing.sort" :min="0" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="editing.enabled" />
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
import { Search, Plus, Van } from '@element-plus/icons-vue';
import request from '@/utils/request';
import { pickList, pickTotal } from '@/utils/resp';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const keyword = ref('');
const loading = ref(false);
const dialog = ref(false);
const editing = ref({});
const saving = ref(false);
const selected = ref([]);

const enabledCount = computed(() => list.value.filter(r => r.enabled).length);

async function load() {
  loading.value = true;
  try {
    const r = await request.get('/admin/logistics-companies', { params: { keyword: keyword.value, page: page.value } });
    list.value = pickList(r);
    total.value = pickTotal(r);
  } finally { loading.value = false; }
}
function openCreate() { editing.value = { enabled: true, sort: 0 }; dialog.value = true; }
function openEdit(row) { editing.value = { ...row }; dialog.value = true; }
async function save() {
  saving.value = true;
  try {
    if (editing.value.id) await request.put(`/admin/logistics-companies/${editing.value.id}`, editing.value);
    else await request.post('/admin/logistics-companies', editing.value);
    ElMessage.success('保存成功');
    dialog.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); }
  finally { saving.value = false; }
}
async function toggle(row) {
  await request.put(`/admin/logistics-companies/${row.id}`, { enabled: row.enabled });
}
async function del(row) {
  await ElMessageBox.confirm(`删除 ${row.name}?`, '提示', { type: 'warning' });
  await request.delete(`/admin/logistics-companies/${row.id}`);
  ElMessage.success('已删除');
  load();
}
async function batch(enabled) {
  await request.post('/admin/logistics-companies/batch-toggle', { ids: selected.value.map(x => x.id), enabled });
  ElMessage.success(`已${enabled ? '启用' : '禁用'} ${selected.value.length} 项`);
  load();
}
onMounted(load);
</script>

<style scoped>
.logistics-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.hd-actions { display: flex; gap: 8px; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cell-company { display: flex; gap: 10px; align-items: center; }
.company-logo {
  width: 40px; height: 40px;
  border-radius: 8px;
  background: #f5f7fa;
  flex-shrink: 0;
}
.company-logo-empty {
  background: linear-gradient(135deg, #409eff, #6366f1);
  color: #fff;
  font-weight: 600;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
}
.company-name { font-weight: 600; color: #1f2d3d; font-size: 14px; }
.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }

.batch-bar {
  padding: 12px 16px;
  background: #ecf5ff;
  border-radius: 8px;
  margin-top: 12px;
  display: flex;
  gap: 12px;
  align-items: center;
  color: #1f2d3d;
}
</style>
