<template>
  <div class="withdraw-page">
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="24" :sm="8">
        <StatCard label="可提现余额" :value="info?.balance || 0" prefix="¥" sub="可发起提现申请" icon="Wallet" theme="blue" />
      </el-col>
      <el-col :xs="12" :sm="8">
        <StatCard label="冻结余额" :value="info?.frozen_balance || 0" prefix="¥" sub="提现审核中" icon="Tickets" theme="orange" />
      </el-col>
      <el-col :xs="12" :sm="8">
        <StatCard label="累计收入" :value="info?.total_revenue || 0" prefix="¥" sub="历史成交" icon="TrendCharts" theme="green" />
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header><span class="card-title">提现申请</span></template>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px" style="max-width:520px">
        <el-form-item label="提现金额" prop="amount">
          <el-input-number v-model="form.amount" :precision="2" :min="0.01" :max="Number(info?.balance) || 99999" style="width:100%" />
          <div class="text-muted mt-12">最大可提现 ¥ {{ Number(info?.balance || 0).toFixed(2) }}</div>
        </el-form-item>
        <el-form-item label="开户行" prop="bank_name"><el-input v-model="form.bank_name" placeholder="如 招商银行 XX 支行" /></el-form-item>
        <el-form-item label="银行账号" prop="bank_account"><el-input v-model="form.bank_account" placeholder="请输入银行账号" /></el-form-item>
        <el-form-item label="开户人" prop="bank_holder"><el-input v-model="form.bank_holder" placeholder="请输入开户人姓名" /></el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting" :icon="Money" @click="submit">提交申请</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Money } from '@element-plus/icons-vue';
import { merchantHomeApi } from '@/api';
import StatCard from '@/components/StatCard.vue';

const info = ref(null);
const submitting = ref(false);
const formRef = ref(null);
const form = ref({ amount: 0, bank_name: '', bank_account: '', bank_holder: '' });
const rules = {
  amount: [{ required: true, message: '请填提现金额', trigger: 'blur' }, { type: 'number', min: 0.01, message: '金额必须大于 0' }],
  bank_name: [{ required: true, message: '请填开户行', trigger: 'blur' }],
  bank_account: [{ required: true, message: '请填银行账号', trigger: 'blur' }],
  bank_holder: [{ required: true, message: '请填开户人', trigger: 'blur' }],
};

onMounted(async () => { info.value = await merchantHomeApi.info(); });

async function submit() {
  if (!formRef.value) return;
  try { await formRef.value.validate() } catch { return }
  submitting.value = true;
  try {
    await merchantHomeApi.withdraw(form.value);
    ElMessage.success('已提交，等待平台审核');
    info.value = await merchantHomeApi.info();
  } finally { submitting.value = false; }
}
</script>

<style scoped>
.withdraw-page { display: flex; flex-direction: column; gap: 16px; }
.stat-row .el-col { margin-bottom: 16px; }
.card-title { font-weight: 600; color: #1f2d3d; }
.text-muted { color: #8492a6; font-size: 12px; }
.mt-12 { margin-top: 6px; }
</style>
