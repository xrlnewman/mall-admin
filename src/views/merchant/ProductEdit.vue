<template>
  <div class="prod-edit">
    <el-card shadow="never" class="head-card">
      <div class="head">
        <el-button :icon="ArrowLeft" link @click="$router.back()">返回</el-button>
        <span class="head-title">{{ id ? '编辑商品' : '新增商品' }}</span>
        <div class="filler" />
        <el-button @click="$router.back()">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </div>
      <el-steps :active="activeStep" finish-status="success" align-center class="mt-20">
        <el-step title="基本信息" description="名称 / 编码 / 分类" />
        <el-step title="图文详情" description="主图 / 描述" />
        <el-step title="价格库存" description="售价 / 库存" />
        <el-step title="上架信息" description="状态 / 商城" />
      </el-steps>
    </el-card>

    <el-card shadow="never" class="form-card">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" status-icon>
        <!-- 步骤 0：基本信息 -->
        <div v-show="activeStep === 0">
          <div class="section-title">基本信息</div>
          <el-row :gutter="20">
            <el-col :span="12">
              <el-form-item label="商品编码" prop="code"><el-input v-model="form.code" placeholder="如 P0001" /></el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="商品名称" prop="name"><el-input v-model="form.name" placeholder="请输入商品名称" /></el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="20">
            <el-col :span="12">
              <el-form-item label="单位"><el-input v-model="form.unit" placeholder="如 件 / 盒 / 千克" /></el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="规格"><el-input v-model="form.spec" placeholder="如 500g/盒" /></el-form-item>
            </el-col>
          </el-row>
        </div>

        <!-- 步骤 1：图文详情 -->
        <div v-show="activeStep === 1">
          <div class="section-title">图文详情</div>
          <el-form-item label="主图">
            <div class="img-uploader">
              <div v-if="form.image" class="img-preview">
                <el-image :src="form.image" fit="cover" class="thumb" />
                <div class="img-overlay">
                  <el-button :icon="Delete" circle size="small" @click="form.image = ''" />
                </div>
              </div>
              <div v-else class="img-placeholder" @click="pickImage">
                <el-icon :size="24"><Plus /></el-icon>
                <span class="text-muted">点击设置主图</span>
              </div>
            </div>
            <el-input v-model="form.image" placeholder="图片 URL（接入 OSS 上传后自动填充）" style="margin-top: 10px" />
          </el-form-item>
          <el-form-item label="商品描述">
            <el-input v-model="form.description" type="textarea" :rows="6" placeholder="详细介绍商品卖点、用法、注意事项..." />
          </el-form-item>
        </div>

        <!-- 步骤 2：价格库存 -->
        <div v-show="activeStep === 2">
          <div class="section-title">价格</div>
          <el-row :gutter="20">
            <el-col :span="6">
              <el-form-item label="成本价">
                <el-input-number v-model="form.cost_price" :precision="2" :min="0" :step="0.1" style="width:100%" />
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="采购价">
                <el-input-number v-model="form.purchase_price" :precision="2" :min="0" :step="0.1" style="width:100%" />
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="销售价" prop="sales_price">
                <el-input-number v-model="form.sales_price" :precision="2" :min="0" :step="0.1" style="width:100%" />
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="零售价">
                <el-input-number v-model="form.retail_price" :precision="2" :min="0" :step="0.1" style="width:100%" />
              </el-form-item>
            </el-col>
          </el-row>
          <div class="section-title">库存</div>
          <el-row :gutter="20">
            <el-col :span="8">
              <el-form-item label="安全库存">
                <el-input-number v-model="form.safety_stock" :precision="0" :min="0" style="width:100%" />
              </el-form-item>
            </el-col>
          </el-row>
        </div>

        <!-- 步骤 3：上架 -->
        <div v-show="activeStep === 3">
          <div class="section-title">商品状态</div>
          <el-form-item label="启用商品">
            <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
          </el-form-item>
          <el-form-item label="上架到商城">
            <el-switch v-model="form.is_published" :active-value="1" :inactive-value="0" active-text="已上架" inactive-text="未上架" />
          </el-form-item>

          <div class="summary-card">
            <div class="summary-title">提交前请确认</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="编码">{{ form.code || '-' }}</el-descriptions-item>
              <el-descriptions-item label="名称">{{ form.name || '-' }}</el-descriptions-item>
              <el-descriptions-item label="售价">¥ {{ Number(form.sales_price || 0).toFixed(2) }}</el-descriptions-item>
              <el-descriptions-item label="安全库存">{{ form.safety_stock || 0 }}</el-descriptions-item>
              <el-descriptions-item label="状态">{{ form.status ? '启用' : '禁用' }}</el-descriptions-item>
              <el-descriptions-item label="商城上架">{{ form.is_published ? '是' : '否' }}</el-descriptions-item>
            </el-descriptions>
          </div>
        </div>

        <!-- 步骤按钮 -->
        <div class="step-bar">
          <el-button v-if="activeStep > 0" @click="activeStep--">上一步</el-button>
          <el-button v-if="activeStep < 3" type="primary" @click="activeStep++">下一步</el-button>
          <el-button v-if="activeStep === 3" type="success" :loading="saving" @click="save">提交保存</el-button>
        </div>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowLeft, Delete, Plus } from '@element-plus/icons-vue';
import { productApi } from '@/api';

const route = useRoute(); const router = useRouter();
const id = route.params.id;
const formRef = ref(null);
const saving = ref(false);
const activeStep = ref(0);

const form = ref({
  code: '', name: '', unit: '个', spec: '', image: '',
  cost_price: 0, purchase_price: 0, sales_price: 0, retail_price: 0,
  safety_stock: 0, description: '', status: 1, is_published: 0,
});
const rules = {
  code: [{ required: true, message: '请填编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填名称', trigger: 'blur' }],
  sales_price: [{ required: true, message: '请填售价', trigger: 'blur' }],
};

async function pickImage() {
  const r = await ElMessageBox.prompt('请输入图片 URL（如已对接 OSS 可改为上传）', '设置主图').catch(() => null);
  if (r?.value) form.value.image = r.value;
}

onMounted(async () => {
  if (id) {
    const d = await productApi.detail(id);
    Object.assign(form.value, d.product || d);
  }
});

async function save() {
  if (!formRef.value) return;
  try { await formRef.value.validate() } catch { ElMessage.warning('请补全必填项'); return }
  saving.value = true;
  try {
    if (id) await productApi.update(id, form.value);
    else await productApi.create(form.value);
    ElMessage.success('已保存');
    router.back();
  } finally { saving.value = false; }
}
</script>

<style scoped>
.prod-edit { display: flex; flex-direction: column; gap: 16px; }
.head-card, .form-card { background: #fff; }
.head { display: flex; align-items: center; gap: 12px; }
.head-title { font-size: 18px; font-weight: 600; color: #1f2d3d; }
.filler { flex: 1; }
.mt-20 { margin-top: 20px; }

.section-title {
  font-weight: 600;
  color: #1f2d3d;
  font-size: 14px;
  padding-left: 10px;
  border-left: 3px solid #409eff;
  margin: 4px 0 20px;
}

.img-uploader { display: flex; align-items: flex-start; gap: 14px; }
.img-preview { position: relative; }
.thumb { width: 140px; height: 140px; border-radius: 8px; border: 1px solid #ebeef5; object-fit: cover; }
.img-overlay { position: absolute; top: 4px; right: 4px; }
.img-placeholder {
  width: 140px; height: 140px;
  border: 1px dashed #d4d8e0; border-radius: 8px;
  display: flex; flex-direction: column; justify-content: center; align-items: center;
  gap: 6px; cursor: pointer; color: #8492a6; font-size: 13px;
  transition: all 0.2s;
}
.img-placeholder:hover { border-color: #409eff; color: #409eff; background: #ecf5ff; }
.text-muted { color: #8492a6; font-size: 12px; }

.summary-card {
  margin-top: 16px;
  background: #f5f9ff;
  border-left: 3px solid #409eff;
  border-radius: 6px;
  padding: 14px;
}
.summary-title { font-weight: 600; color: #1f2d3d; margin-bottom: 12px; }

.step-bar {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
  display: flex;
  justify-content: center;
  gap: 12px;
}
</style>
