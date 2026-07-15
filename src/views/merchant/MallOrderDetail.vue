<template>
  <div class="order-detail" v-loading="loading">
    <el-card shadow="never" class="head-card">
      <div class="head">
        <el-button :icon="ArrowLeft" link @click="$router.back()">返回订单列表</el-button>
        <div v-if="order" class="head-info">
          <span class="order-no">订单号 {{ order.order_no }}</span>
          <el-tag :type="statusType(order.status)" effect="dark" round size="default">{{ statusText(order.status) }}</el-tag>
        </div>
        <div class="filler" />
        <el-button v-if="order?.status === 'paid'" type="primary" :icon="Van" @click="dialog = true">立即发货</el-button>
        <el-button :icon="ChatLineSquare" @click="editRemark">备注</el-button>
      </div>
    </el-card>

    <template v-if="order">
      <!-- 状态时间线 -->
      <el-card shadow="never" class="section">
        <template #header><span class="card-title">订单进度</span></template>
        <el-steps :active="activeStep" finish-status="success" align-center>
          <el-step title="下单" :description="formatTime(order.created_at)" />
          <el-step title="付款" :description="formatTime(order.paid_at)" />
          <el-step title="发货" :description="formatTime(order.shipped_at)" />
          <el-step title="收货" :description="formatTime(order.received_at)" />
          <el-step title="完成" :description="formatTime(order.completed_at)" />
        </el-steps>
      </el-card>

      <el-row :gutter="16">
        <el-col :xs="24" :lg="16">
          <!-- 商品 -->
          <el-card shadow="never" class="section">
            <template #header><span class="card-title">商品清单</span></template>
            <el-table :data="order.items || []" stripe>
              <el-table-column label="图" width="80">
                <template #default="{ row }">
                  <el-image :src="row.product_image" fit="cover" class="prod-img">
                    <template #error><div class="prod-img-empty"><el-icon><Picture /></el-icon></div></template>
                  </el-image>
                </template>
              </el-table-column>
              <el-table-column prop="product_name" label="商品" min-width="220" show-overflow-tooltip />
              <el-table-column prop="sku_spec" label="规格" min-width="140" />
              <el-table-column label="单价" width="110" align="right">
                <template #default="{ row }">¥ {{ Number(row.unit_price || 0).toFixed(2) }}</template>
              </el-table-column>
              <el-table-column prop="quantity" label="数量" width="80" align="right" />
              <el-table-column label="小计" width="120" align="right">
                <template #default="{ row }"><span class="text-strong text-warn">¥ {{ Number(row.amount || 0).toFixed(2) }}</span></template>
              </el-table-column>
            </el-table>

            <div class="amount-summary">
              <div class="row"><span>商品总额</span><span>¥ {{ Number(order.total_amount || order.goods_amount || 0).toFixed(2) }}</span></div>
              <div class="row"><span>运费</span><span>¥ {{ Number(order.shipping_fee || 0).toFixed(2) }}</span></div>
              <div class="row" v-if="order.coupon_amount"><span>优惠券</span><span class="text-down">- ¥ {{ Number(order.coupon_amount).toFixed(2) }}</span></div>
              <div class="row total"><span>实付金额</span><span>¥ {{ Number(order.grand_total || 0).toFixed(2) }}</span></div>
            </div>
          </el-card>
        </el-col>

        <el-col :xs="24" :lg="8">
          <!-- 买家 / 地址 -->
          <el-card shadow="never" class="section">
            <template #header><span class="card-title">买家信息</span></template>
            <div class="info-line">
              <el-avatar :size="42" :src="order.user?.avatar">
                {{ (order.user?.nickname || 'U').charAt(0) }}
              </el-avatar>
              <div>
                <div class="text-strong">{{ order.user?.nickname || '匿名买家' }}</div>
                <div class="text-muted">{{ order.user?.phone || '-' }}</div>
              </div>
            </div>
            <el-divider />
            <div class="text-muted">买家备注</div>
            <div class="mb-12">{{ order.user_remark || '无' }}</div>
            <div class="text-muted">商户备注</div>
            <div>{{ order.merchant_remark || '无' }}</div>
          </el-card>

          <el-card shadow="never" class="section">
            <template #header><span class="card-title">收货地址</span></template>
            <div class="addr">
              <div class="text-strong">{{ order.ship_name }} <span class="text-muted">{{ order.ship_phone }}</span></div>
              <div class="addr-detail">
                {{ (order.ship_province || '') + (order.ship_city || '') + (order.ship_district || '') + (order.ship_detail || '') }}
              </div>
            </div>
          </el-card>

          <el-card v-if="order.shipping_company || order.tracking_no" shadow="never" class="section">
            <template #header><span class="card-title">物流信息</span></template>
            <div class="text-muted">物流公司</div>
            <div class="mb-12">{{ order.shipping_company || '-' }}</div>
            <div class="text-muted">运单号</div>
            <div>{{ order.tracking_no || '-' }}</div>
          </el-card>
        </el-col>
      </el-row>
    </template>

    <el-dialog v-model="dialog" title="订单发货" width="460px">
      <el-form ref="shipFormRef" :model="shipForm" :rules="shipRules" label-width="90px">
        <el-form-item label="物流公司" prop="shipping_company">
          <el-input v-model="shipForm.shipping_company" placeholder="如 顺丰速运" />
        </el-form-item>
        <el-form-item label="运单号" prop="tracking_no">
          <el-input v-model="shipForm.tracking_no" placeholder="请输入运单号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="shipping" @click="ship">确认发货</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import dayjs from 'dayjs';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowLeft, Van, Picture, ChatLineSquare } from '@element-plus/icons-vue';
import { mallOrderApi } from '@/api';

const order = ref(null);
const loading = ref(false);
const route = useRoute();

const dialog = ref(false);
const shipping = ref(false);
const shipFormRef = ref(null);
const shipForm = ref({ shipping_company: '', tracking_no: '' });
const shipRules = {
  shipping_company: [{ required: true, message: '请填物流公司', trigger: 'blur' }],
  tracking_no: [{ required: true, message: '请填运单号', trigger: 'blur' }, { pattern: /^[A-Za-z0-9-]{6,30}$/, message: '运单号格式不正确' }],
};

const activeStep = computed(() => {
  const s = order.value?.status;
  return { pending_pay: 0, paid: 2, shipped: 3, completed: 5, cancelled: 0, refunded: 0 }[s] ?? 0;
});

async function load() {
  loading.value = true;
  try {
    order.value = await mallOrderApi.detail(route.params.id);
  } finally { loading.value = false; }
}

async function ship() {
  if (!shipFormRef.value) return;
  try { await shipFormRef.value.validate() } catch { return }
  shipping.value = true;
  try {
    await mallOrderApi.ship(order.value.id, shipForm.value);
    ElMessage.success('已发货');
    dialog.value = false;
    load();
  } catch (e) { ElMessage.error(e.message || '发货失败') }
  finally { shipping.value = false; }
}

async function editRemark() {
  const r = await ElMessageBox.prompt('请输入商户备注', '编辑备注', {
    inputValue: order.value?.merchant_remark || '',
    inputType: 'textarea',
  }).catch(() => null);
  if (!r) return;
  await mallOrderApi.updateRemark(order.value.id, r.value);
  ElMessage.success('已更新');
  load();
}

function statusText(s) { return { pending_pay: '待付款', paid: '待发货', shipped: '待收货', completed: '已完成', cancelled: '已取消', refunded: '已退款' }[s] || s || '-'; }
function statusType(s) { return { pending_pay: 'warning', paid: 'primary', shipped: 'info', completed: 'success', cancelled: 'danger', refunded: 'info' }[s] || ''; }
function formatTime(t) { return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : ''; }

onMounted(load);
</script>

<style scoped>
.order-detail { display: flex; flex-direction: column; gap: 16px; }
.head { display: flex; align-items: center; gap: 14px; }
.head-info { display: flex; align-items: center; gap: 12px; }
.order-no { font-size: 16px; font-weight: 600; color: #1f2d3d; }
.filler { flex: 1; }
.card-title { font-weight: 600; color: #1f2d3d; }

.section { margin-bottom: 16px; }

.prod-img { width: 56px; height: 56px; border-radius: 6px; border: 1px solid #ebeef5; }
.prod-img-empty {
  width: 56px; height: 56px; border-radius: 6px;
  display: flex; justify-content: center; align-items: center;
  background: #f5f7fa; color: #b3becc; font-size: 22px;
}

.amount-summary {
  margin-top: 16px;
  padding: 16px;
  background: #f9fafc;
  border-radius: 8px;
  max-width: 360px;
  margin-left: auto;
}
.amount-summary .row {
  display: flex; justify-content: space-between;
  padding: 6px 0; color: #4c5563; font-size: 13px;
}
.amount-summary .row.total {
  margin-top: 8px; padding-top: 12px;
  border-top: 1px dashed #d4d8e0;
  font-size: 16px; color: #f56c6c; font-weight: 700;
}

.info-line { display: flex; gap: 12px; align-items: center; }
.addr-detail { color: #4c5563; line-height: 1.5; margin-top: 6px; }

.text-strong { color: #1f2d3d; font-weight: 600; }
.text-muted { color: #8492a6; font-size: 12px; }
.text-warn { color: #e6a23c; }
.text-down { color: #f56c6c; }
.mb-12 { margin-bottom: 12px; }
</style>
