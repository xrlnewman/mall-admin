<template>
  <div class="config-page">
    <div class="page-title">
      <el-icon><Setting /></el-icon>
      系统配置中心
    </div>
    <el-tabs v-model="activeGroup" tab-position="left" class="cfg-tabs" @tab-change="loadGroup">
      <el-tab-pane
        v-for="g in groups"
        :key="g.group"
        :label="`${g.title} (${g.count})`"
        :name="g.group"
      >
        <el-card v-loading="loading">
          <template #header>
            <div class="header-flex">
              <span><strong>{{ g.title }}</strong></span>
              <div>
                <el-button v-if="canTest" size="small" type="warning" :loading="testing" @click="testConnection">连通性测试</el-button>
                <el-button size="small" type="success" :loading="saving" @click="save">保存</el-button>
              </div>
            </div>
          </template>

          <el-form label-position="top" class="cfg-form">
            <el-form-item v-for="item in configs" :key="item.id">
              <template #label>
                <span>{{ item.title }}</span>
                <el-tag v-if="item.is_secret" size="small" type="warning" effect="plain" style="margin-left:8px">敏感</el-tag>
                <el-tag v-if="item.is_public" size="small" type="success" effect="plain" style="margin-left:6px">前端可见</el-tag>
                <div v-if="item.description" class="cfg-desc">{{ item.description }}</div>
              </template>

              <!-- 不同类型不同输入控件 -->
              <el-input
                v-if="item.type === 'text'"
                v-model="form[item.key]"
                :placeholder="item.is_secret ? '保留为空则不修改' : '请输入'"
                clearable
              />
              <el-input
                v-else-if="item.type === 'password'"
                v-model="form[item.key]"
                type="password"
                :placeholder="item.is_secret ? '已加密存储，留空不修改' : ''"
                show-password
                clearable
              />
              <el-input-number
                v-else-if="item.type === 'number'"
                v-model="form[item.key]"
                :min="0"
                style="width: 200px"
              />
              <el-switch
                v-else-if="item.type === 'boolean'"
                v-model="form[item.key]"
              />
              <el-input
                v-else-if="item.type === 'json'"
                v-model="form[item.key]"
                type="textarea"
                :rows="4"
                placeholder="JSON 字符串"
              />
              <el-input v-else v-model="form[item.key]" />
            </el-form-item>
          </el-form>
        </el-card>

        <!-- 测试结果 -->
        <el-card v-if="testResult" style="margin-top: 16px">
          <template #header>
            <span :class="testResult.ok ? 'ok' : 'fail'">
              <el-icon><CircleCheck v-if="testResult.ok" /><CircleClose v-else /></el-icon>
              {{ testResult.ok ? '连通性测试通过' : '测试失败' }}
            </span>
          </template>
          <pre>{{ JSON.stringify(testResult, null, 2) }}</pre>
        </el-card>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, CircleClose, Setting } from '@element-plus/icons-vue'
import request from '@/utils/request'
import { pickList } from '@/utils/resp'

const groups = ref([])
const activeGroup = ref('')
const configs = ref([])
const form = ref({})
const loading = ref(false)
const saving = ref(false)
const testing = ref(false)
const testResult = ref(null)

const canTest = computed(() => ['sms', 'oss', 'payment', 'wechat', 'logistics', 'mail'].includes(activeGroup.value))

async function loadGroups() {
  const r = await request.get('/admin/configs/groups')
  groups.value = pickList(r)
  if (groups.value.length && !activeGroup.value) {
    activeGroup.value = groups.value[0].group
    loadGroup(activeGroup.value)
  }
}

async function loadGroup(group) {
  if (!group) return
  loading.value = true
  testResult.value = null
  try {
    const r = await request.get(`/admin/configs/${group}`)
    configs.value = pickList(r)
    form.value = configs.value.reduce((acc, c) => {
      // 敏感字段表单值留空，让用户决定是否修改
      acc[c.key] = c.is_secret ? '' : (c.value ?? '')
      return acc
    }, {})
  } finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true
  try {
    // 过滤掉空敏感字段（保持原值）
    const payload = {}
    configs.value.forEach(c => {
      const v = form.value[c.key]
      if (c.is_secret && (v === '' || v == null)) return  // 留空不改
      payload[c.key] = v
    })
    const r = await request.put(`/admin/configs/${activeGroup.value}`, { configs: payload })
    ElMessage.success(`已保存 ${r?.updated ?? r?.data?.updated ?? 0} 项`)
    loadGroup(activeGroup.value)
  } catch (e) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function testConnection() {
  testing.value = true
  testResult.value = null
  try {
    const extras = await collectExtras()
    if (extras === false) return
    const r = await request.post(`/admin/configs/${activeGroup.value}/test`, extras)
    testResult.value = r?.data && typeof r.data === 'object' ? r.data : r
    if (testResult.value?.ok) ElMessage.success('连通性测试通过')
    else ElMessage.warning('测试未通过，请检查')
  } catch (e) {
    testResult.value = { ok: false, error: e.message }
  } finally {
    testing.value = false
  }
}

async function collectExtras() {
  if (activeGroup.value === 'sms') {
    try {
      const { value: phone } = await ElMessageBox.prompt('请输入测试手机号', '发送测试短信', {
        inputPattern: /^1[3-9]\d{9}$/, inputErrorMessage: '手机号格式不正确',
      })
      return { phone }
    } catch { return false }
  }
  if (activeGroup.value === 'mail') {
    try {
      const { value: to } = await ElMessageBox.prompt('请输入测试邮箱', '发送测试邮件', {
        inputPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, inputErrorMessage: '邮箱格式不正确',
      })
      return { to }
    } catch { return false }
  }
  return {}
}

onMounted(loadGroups)
</script>

<style scoped>
.config-page { padding: 0; }
.page-title {
  font-size: 18px;
  font-weight: 600;
  color: #1f2d3d;
  margin: 0 0 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.cfg-tabs {
  background: #fff;
  border-radius: 10px;
  padding: 16px 8px;
  box-shadow: 0 1px 2px rgba(0,21,41,0.04), 0 4px 16px rgba(0,21,41,0.04);
  min-height: calc(100vh - 130px);
}
.cfg-tabs :deep(.el-tabs__item) { font-size: 14px; padding: 0 16px !important; height: 44px; line-height: 44px; }
.cfg-tabs :deep(.el-tabs__item.is-active) { font-weight: 600; }
.cfg-tabs :deep(.el-tabs__active-bar) { background: #409eff; }

.header-flex { display: flex; justify-content: space-between; align-items: center; }
.cfg-form { max-width: 720px; }
.cfg-desc { font-size: 12px; color: #909399; font-weight: normal; margin-top: 2px; }
.ok { color: #67c23a; display: flex; align-items: center; gap: 4px; }
.fail { color: #f56c6c; display: flex; align-items: center; gap: 4px; }
pre {
  background: #f5f7fa;
  padding: 12px;
  border-radius: 6px;
  max-height: 300px;
  overflow: auto;
  font-size: 12px;
  color: #4c5563;
  border: 1px solid #ebeef5;
}
</style>
