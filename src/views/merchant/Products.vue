<template>
  <div class="products-page">
    <el-card shadow="never">
      <div class="toolbar">
        <el-input
          v-model="filters.keyword"
          placeholder="搜索名称 / 编码 / 条码"
          clearable
          :prefix-icon="Search"
          style="width:260px"
          @keyup.enter="reload"
        />
        <el-select v-model="filters.status" placeholder="状态" clearable style="width:120px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
        <el-select v-model="filters.published" placeholder="商城上架" clearable style="width:130px">
          <el-option label="已上架" :value="1" />
          <el-option label="未上架" :value="0" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="reload">查询</el-button>
        <el-button :icon="Refresh" @click="resetFilters">重置</el-button>
        <div class="filler" />
        <el-button v-if="selected.length" type="success" :icon="Top" plain @click="batchPublish(1)">
          批量上架 ({{ selected.length }})
        </el-button>
        <el-button v-if="selected.length" type="warning" :icon="Bottom" plain @click="batchPublish(0)">
          批量下架
        </el-button>
        <el-button type="primary" :icon="Plus" @click="$router.push('/merchant/products/edit')">新增商品</el-button>
      </div>

      <el-table :data="list" v-loading="loading" stripe class="mt-12" @selection-change="onSelectionChange">
        <el-table-column type="selection" width="44" />
        <el-table-column label="图" width="80">
          <template #default="{ row }">
            <el-image
              :src="row.image"
              :preview-src-list="row.image ? [row.image] : []"
              fit="cover"
              class="prod-img"
              hide-on-click-modal
            >
              <template #error>
                <div class="prod-img-empty">
                  <el-icon><Picture /></el-icon>
                </div>
              </template>
            </el-image>
          </template>
        </el-table-column>
        <el-table-column label="商品" min-width="240">
          <template #default="{ row }">
            <div class="cell-prod">
              <div class="prod-name">{{ row.name }}</div>
              <div class="prod-meta">
                <span>编码：{{ row.code || '-' }}</span>
                <el-divider direction="vertical" />
                <span>{{ row.category?.name || '未分类' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="售价" width="120" align="right">
          <template #default="{ row }">
            <span class="text-strong text-warn">¥ {{ Number(row.sales_price || 0).toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="库存" width="100" align="right">
          <template #default="{ row }">
            <span :class="stockClass(row)">{{ getStock(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="80">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'info'" size="small" effect="light">
              {{ row.status ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="商城" width="100">
          <template #default="{ row }">
            <el-switch v-model="row.is_published" :active-value="1" :inactive-value="0" @change="togglePublish(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="$router.push(`/merchant/products/edit/${row.id}`)">编辑</el-button>
            <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无商品" /></template>
      </el-table>

      <el-pagination
        v-model:current-page="page"
        :page-size="20"
        :total="total"
        layout="total, prev, pager, next, jumper"
        background
        @current-change="reload"
      />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Search, Refresh, Plus, Picture, Top, Bottom } from '@element-plus/icons-vue';
import { productApi } from '@/api';

const list = ref([]);
const page = ref(1);
const total = ref(0);
const loading = ref(false);
const filters = reactive({ keyword: '', status: '', published: '' });
const selected = ref([]);

async function reload() {
  loading.value = true;
  try {
    const r = await productApi.list({ page: page.value, per_page: 20, ...filters });
    list.value = r.data || r.list || [];
    total.value = r.total || 0;
  } finally { loading.value = false; }
}

function resetFilters() {
  filters.keyword = ''; filters.status = ''; filters.published = '';
  page.value = 1; reload();
}

function onSelectionChange(rows) {
  selected.value = rows;
}

function getStock(row) {
  if (row.total_stock != null) return row.total_stock;
  return row.stocks?.reduce?.((s, i) => s + Number(i.quantity || 0), 0) || 0;
}
function stockClass(row) {
  const stock = getStock(row);
  if (stock <= 0) return 'text-down text-strong';
  if (row.safety_stock && stock <= row.safety_stock) return 'text-warn text-strong';
  return 'text-strong';
}

async function remove(row) {
  await ElMessageBox.confirm(`确认删除商品「${row.name}」？此操作不可恢复`, '提示', { type: 'warning' });
  await productApi.remove(row.id);
  ElMessage.success('已删除');
  reload();
}

async function togglePublish(row) {
  try {
    await productApi.update(row.id, { is_published: row.is_published });
    ElMessage.success(row.is_published ? '已上架' : '已下架');
  } catch (e) {
    row.is_published = row.is_published ? 0 : 1;
    ElMessage.error(e.message || '操作失败');
  }
}

async function batchPublish(value) {
  await ElMessageBox.confirm(
    `确认${value ? '上架' : '下架'}选中的 ${selected.value.length} 个商品？`,
    '批量操作',
    { type: 'warning' }
  );
  try {
    await Promise.all(selected.value.map(r => productApi.update(r.id, { is_published: value })));
    ElMessage.success('操作成功');
    reload();
  } catch (e) { ElMessage.error(e.message || '部分商品操作失败'); reload(); }
}

onMounted(reload);
</script>

<style scoped>
.products-page { display: flex; flex-direction: column; gap: 16px; }
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.filler { flex: 1; }
.prod-img { width: 56px; height: 56px; border-radius: 6px; border: 1px solid #ebeef5; }
.prod-img-empty {
  width: 56px; height: 56px; border-radius: 6px;
  display: flex; justify-content: center; align-items: center;
  background: #f5f7fa; color: #b3becc; font-size: 22px;
}
.cell-prod {}
.prod-name { font-weight: 600; color: #1f2d3d; font-size: 14px; line-height: 1.4; }
.prod-meta { font-size: 12px; color: #8492a6; margin-top: 4px; }
.text-strong { font-weight: 600; color: #1f2d3d; }
.text-warn { color: #e6a23c; }
.text-down { color: #f56c6c; }
.mt-12 { margin-top: 12px; }
</style>
