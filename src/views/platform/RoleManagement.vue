<template>
  <div class="role-page">
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="角色总数" :value="list.length" sub="含内置" icon="Medal" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="权限项" :value="permTotal" sub="可分配权限" icon="Key" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="自定义角色" :value="customCount" sub="非内置" icon="Plus" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="账号总数" :value="totalUsers" sub="已分配角色" icon="User" theme="purple" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title"><el-icon><Medal /></el-icon> 角色管理</span>
          <el-button type="primary" :icon="Plus" @click="add">新建角色</el-button>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading">
        <el-table-column label="角色" min-width="200">
          <template #default="{ row }">
            <div class="role-cell">
              <span class="role-name">{{ row.label }}</span>
              <el-tag v-if="row.builtin" size="small" type="info" effect="plain">内置</el-tag>
            </div>
            <div class="text-muted">{{ row.name }}</div>
          </template>
        </el-table-column>
        <el-table-column label="权限数" width="100" align="center">
          <template #default="{ row }"><el-tag size="small" effect="light">{{ row.permissions_count }}</el-tag></template>
        </el-table-column>
        <el-table-column label="账号数" width="100" align="center">
          <template #default="{ row }">{{ row.users_count }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="edit(row)">配置权限</el-button>
            <el-button v-if="!row.builtin" link type="danger" size="small" @click="del(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" :title="editing ? `配置权限 · ${form.label || form.name}` : '新建角色'" width="720px" :close-on-click-modal="false" top="5vh">
      <el-form :model="form" label-width="80px">
        <el-form-item v-if="!editing" label="角色标识"><el-input v-model="form.name" placeholder="英文标识，如 finance-staff" /></el-form-item>
        <el-form-item label="权限">
          <div class="perm-tree">
            <div class="perm-toolbar">
              <el-button link type="primary" size="small" @click="checkAll(true)">全选</el-button>
              <el-button link size="small" @click="checkAll(false)">清空</el-button>
              <span class="perm-count">已选 {{ form.permissions.length }} / {{ permTotal }}</span>
            </div>
            <div v-for="g in permGroups" :key="g.module" class="perm-group">
              <div class="perm-group-hd">
                <el-checkbox :model-value="groupAllChecked(g)" :indeterminate="groupIndeterminate(g)" @change="toggleGroup(g, $event)">
                  {{ g.label }}
                </el-checkbox>
              </div>
              <el-checkbox-group v-model="form.permissions" class="perm-items">
                <el-checkbox v-for="p in g.permissions" :key="p.name" :value="p.name" :label="p.name">{{ p.label }}</el-checkbox>
              </el-checkbox-group>
            </div>
          </div>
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
import { Medal, Key, Plus, User } from '@element-plus/icons-vue';
import { roleApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const permGroups = ref([]);
const loading = ref(false);
const dialog = ref(false);
const saving = ref(false);
const editing = ref(null);
const form = ref({ name: '', label: '', permissions: [] });

const permTotal = computed(() => permGroups.value.reduce((s, g) => s + g.permissions.length, 0));
const customCount = computed(() => list.value.filter(r => !r.builtin).length);
const totalUsers = computed(() => list.value.reduce((s, r) => s + (r.users_count || 0), 0));

async function load() {
  loading.value = true;
  try {
    list.value = (await roleApi.list()) || [];
    if (!permGroups.value.length) permGroups.value = (await roleApi.permissions()) || [];
  } finally { loading.value = false; }
}
onMounted(load);

function groupAllChecked(g) { return g.permissions.every(p => form.value.permissions.includes(p.name)); }
function groupIndeterminate(g) {
  const n = g.permissions.filter(p => form.value.permissions.includes(p.name)).length;
  return n > 0 && n < g.permissions.length;
}
function toggleGroup(g, checked) {
  const names = g.permissions.map(p => p.name);
  if (checked) form.value.permissions = [...new Set([...form.value.permissions, ...names])];
  else form.value.permissions = form.value.permissions.filter(n => !names.includes(n));
}
function checkAll(v) {
  form.value.permissions = v ? permGroups.value.flatMap(g => g.permissions.map(p => p.name)) : [];
}

function add() {
  editing.value = null;
  form.value = { name: '', label: '', permissions: [] };
  dialog.value = true;
}
function edit(row) {
  editing.value = row;
  form.value = { name: row.name, label: row.label, permissions: [...(row.permissions || [])] };
  dialog.value = true;
}
async function save() {
  if (!editing.value && !form.value.name) return ElMessage.warning('请填写角色标识');
  saving.value = true;
  try {
    if (editing.value) await roleApi.update(editing.value.id, { permissions: form.value.permissions });
    else await roleApi.create({ name: form.value.name, permissions: form.value.permissions });
    ElMessage.success('已保存');
    dialog.value = false;
    load();
  } finally { saving.value = false; }
}
async function del(row) {
  try { await ElMessageBox.confirm(`确定删除角色「${row.label}」？`, '提示', { type: 'warning' }); } catch { return; }
  await roleApi.remove(row.id);
  ElMessage.success('已删除');
  load();
}
</script>

<style scoped>
.role-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }
.role-cell { display: flex; align-items: center; gap: 8px; }
.role-name { font-weight: 600; color: #1f2d3d; }
.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }

.perm-tree { width: 100%; border: 1px solid #ebeef5; border-radius: 8px; }
.perm-toolbar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #f0f2f5; background: #fafbfc; }
.perm-count { margin-left: auto; font-size: 12px; color: #8492a6; }
.perm-group { padding: 8px 12px; border-bottom: 1px dashed #f0f2f5; }
.perm-group:last-child { border-bottom: 0; }
.perm-group-hd { font-weight: 600; margin-bottom: 4px; }
.perm-items { display: flex; flex-wrap: wrap; gap: 4px 18px; padding-left: 24px; }
</style>
