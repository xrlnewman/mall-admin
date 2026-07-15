<template>
  <div class="warehouses-page">
    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="12" :sm="6">
        <StatCard label="仓库总数" :value="list.length" sub="已建仓库" icon="Box" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="启用中" :value="enabledCount" sub="正在运营" icon="CircleCheck" theme="green" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="已停用" :value="list.length - enabledCount" sub="临时关闭" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="6">
        <StatCard label="覆盖区域" :value="regionCount" sub="不同收货地" icon="TrendCharts" theme="purple" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="hd">
          <span class="card-title">
            <el-icon><Box /></el-icon>
            仓库管理
          </span>
          <el-button type="primary" :icon="Plus" @click="add">新增仓库</el-button>
        </div>
      </template>

      <el-table :data="list" stripe v-loading="loading">
        <el-table-column prop="code" label="仓库编码" width="140" />
        <el-table-column label="仓库名称" min-width="180">
          <template #default="{ row }">
            <div class="cell-warehouse">
              <div class="warehouse-icon"><el-icon><Box /></el-icon></div>
              <div>
                <div class="warehouse-name">{{ row.name }}</div>
                <div class="text-muted">{{ row.address || '未填写地址' }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="联系人" width="140">
          <template #default="{ row }">
            <div>{{ row.contact_name || '-' }}</div>
            <div class="text-muted">{{ row.contact_phone || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'info'" effect="light" size="small">
              {{ row.status ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无仓库" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" title="新增仓库" width="520px" :close-on-click-modal="false">
      <el-form :model="form" label-width="90px">
        <el-form-item label="仓库编码"><el-input v-model="form.code" placeholder="如 W001" /></el-form-item>
        <el-form-item label="仓库名称"><el-input v-model="form.name" placeholder="请输入仓库名称" /></el-form-item>
        <el-form-item label="仓库地址"><el-input v-model="form.address" placeholder="详细地址" /></el-form-item>
        <el-form-item label="联系人"><el-input v-model="form.contact_name" /></el-form-item>
        <el-form-item label="联系电话"><el-input v-model="form.contact_phone" /></el-form-item>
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
import { ElMessage } from 'element-plus';
import { Box, Plus } from '@element-plus/icons-vue';
import { warehouseApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const list = ref([]);
const loading = ref(false);
const dialog = ref(false);
const saving = ref(false);
const form = ref({ code: '', name: '', address: '', contact_name: '', contact_phone: '', status: 1 });

const enabledCount = computed(() => list.value.filter(w => w.status).length);
const regionCount = computed(() => {
  const set = new Set();
  list.value.forEach(w => {
    const addr = (w.address || '').slice(0, 3);
    if (addr) set.add(addr);
  });
  return set.size;
});

async function load() {
  loading.value = true;
  try {
    list.value = (await warehouseApi.list()).data || [];
  } finally { loading.value = false; }
}
onMounted(load);

function add() {
  form.value = { code: '', name: '', address: '', contact_name: '', contact_phone: '', status: 1 };
  dialog.value = true;
}
async function save() {
  saving.value = true;
  try {
    await warehouseApi.create(form.value);
    ElMessage.success('已保存');
    dialog.value = false;
    load();
  } finally { saving.value = false; }
}
</script>

<style scoped>
.warehouses-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row { margin-bottom: 0; }
.stat-row .el-col { margin-bottom: 16px; }
.hd { display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; color: #1f2d3d; display: flex; align-items: center; gap: 6px; }

.cell-warehouse { display: flex; gap: 12px; align-items: center; }
.warehouse-icon {
  width: 36px; height: 36px;
  border-radius: 8px;
  background: linear-gradient(135deg, #409eff, #6366f1);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
}
.warehouse-name { font-weight: 600; color: #1f2d3d; font-size: 14px; }
.text-muted { color: #8492a6; font-size: 12px; margin-top: 2px; }
</style>
