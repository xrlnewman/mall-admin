<template>
  <div class="decor-page">
    <!-- 顶部工具栏 -->
    <div class="toolbar">
      <span>
        <el-button :icon="ArrowLeft" link @click="$router.back()">返回</el-button>
        <strong>店铺装修</strong>
      </span>
      <div>
        <el-button @click="resetToTemplate">重置为模板</el-button>
        <el-button type="primary" :loading="saving" @click="save(false)">保存草稿</el-button>
        <el-button type="success" :loading="saving" @click="save(true)">保存并发布</el-button>
      </div>
    </div>

    <div class="decor-body">
      <!-- 左侧：组件库 -->
      <div class="palette">
        <h4>拖拽以下组件到中间预览区</h4>
        <div
          v-for="t in PALETTE"
          :key="t.value"
          class="palette-item"
          draggable="true"
          @dragstart="onDragStartNew($event, t.value)"
        >
          <el-icon><component :is="t.icon" /></el-icon>
          <span>{{ t.label }}</span>
        </div>
      </div>

      <!-- 中间：手机预览 + 可编辑 -->
      <div class="preview-frame">
        <div class="phone">
          <div
            class="canvas"
            @dragover.prevent
            @drop="onDrop"
          >
            <div v-if="!page.blocks.length" class="empty-hint">把左侧组件拖进来</div>
            <div
              v-for="(b, idx) in page.blocks"
              :key="idx"
              class="block"
              :class="{ active: selectedIdx === idx }"
              draggable="true"
              @dragstart="onDragStartMove($event, idx)"
              @click.stop="selectedIdx = idx"
            >
              <div class="block-toolbar">
                <span class="block-label">{{ blockLabel(b.type) }}</span>
                <el-button-group size="small">
                  <el-button :icon="ArrowUp" :disabled="idx === 0" @click.stop="moveUp(idx)" />
                  <el-button :icon="ArrowDown" :disabled="idx === page.blocks.length - 1" @click.stop="moveDown(idx)" />
                  <el-button :icon="Delete" type="danger" @click.stop="remove(idx)" />
                </el-button-group>
              </div>
              <component :is="renderPreview(b.type)" :props-val="b.props" />
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：属性面板 -->
      <div class="props-panel">
        <h4>组件属性</h4>
        <div v-if="selected" class="props-form">
          <component :is="propsEditor(selected.type)" v-model="selected.props" />
        </div>
        <el-empty v-else description="点击中间组件以编辑属性" />
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, h } from 'vue'
import { ElMessage, ElMessageBox, ElInput, ElInputNumber, ElRadioGroup, ElRadio, ElSelect, ElOption } from 'element-plus'
import {
  ArrowLeft, ArrowUp, ArrowDown, Delete,
  Picture, Compass, Goods, Discount, Timer, Files, Reading,
} from '@element-plus/icons-vue'
import request from '@/utils/request'
import { pickId } from '@/utils/resp'

const PALETTE = [
  { value: 'banner', label: '轮播图', icon: Picture },
  { value: 'quick_entry', label: '金刚位', icon: Compass },
  { value: 'product_grid', label: '商品网格', icon: Goods },
  { value: 'product_swiper', label: '商品横滑', icon: Goods },
  { value: 'seckill_section', label: '秒杀专区', icon: Timer },
  { value: 'group_buy_section', label: '拼团专区', icon: Files },
  { value: 'coupon_grid', label: '优惠券', icon: Discount },
  { value: 'image', label: '单图', icon: Picture },
  { value: 'text', label: '文字', icon: Reading },
  { value: 'divider', label: '分隔符', icon: Reading },
]

const page = ref({ id: null, name: '店铺首页', blocks: [], is_published: false })
const selectedIdx = ref(null)
const saving = ref(false)

const selected = computed(() => selectedIdx.value !== null ? page.value.blocks[selectedIdx.value] : null)
const blockLabel = (t) => PALETTE.find(p => p.value === t)?.label || t

// ============ 拖拽 ============
function onDragStartNew(e, type) {
  e.dataTransfer.setData('text/x-new-block', type)
}
function onDragStartMove(e, idx) {
  e.dataTransfer.setData('text/x-move-block', String(idx))
}
function onDrop(e) {
  const newType = e.dataTransfer.getData('text/x-new-block')
  const moveIdx = e.dataTransfer.getData('text/x-move-block')
  if (newType) {
    page.value.blocks.push({ type: newType, props: defaultProps(newType) })
    selectedIdx.value = page.value.blocks.length - 1
  } else if (moveIdx !== '') {
    // 暂时仅支持拖到末尾（细粒度位置需要更多 DOM 逻辑）
    const idx = +moveIdx
    const block = page.value.blocks.splice(idx, 1)[0]
    page.value.blocks.push(block)
    selectedIdx.value = page.value.blocks.length - 1
  }
}

function moveUp(idx) {
  if (idx === 0) return
  ;[page.value.blocks[idx], page.value.blocks[idx - 1]] = [page.value.blocks[idx - 1], page.value.blocks[idx]]
  selectedIdx.value = idx - 1
}
function moveDown(idx) {
  if (idx === page.value.blocks.length - 1) return
  ;[page.value.blocks[idx], page.value.blocks[idx + 1]] = [page.value.blocks[idx + 1], page.value.blocks[idx]]
  selectedIdx.value = idx + 1
}
function remove(idx) {
  page.value.blocks.splice(idx, 1)
  selectedIdx.value = null
}

function defaultProps(type) {
  return {
    banner: { height: 180, items: [] },
    quick_entry: { cols: 4, items: [] },
    product_grid: { title: '推荐商品', layout: 'grid', source: 'manual', product_ids: [] },
    product_swiper: { title: '新品上架', source: 'auto', query: { sort: 'newest', limit: 8 } },
    seckill_section: { title: '限时秒杀' },
    group_buy_section: { title: '拼团专区' },
    coupon_grid: { coupon_ids: [] },
    image: { src: '', link: '' },
    text: { text: '在此输入文字' },
    divider: {},
  }[type] || {}
}

// ============ 预览渲染 ============
function renderPreview(type) {
  return {
    props: ['propsVal'],
    setup(p) {
      return () => {
        const v = p.propsVal || {}
        if (type === 'banner') return h('div', { class: 'pv-banner' }, `[轮播 ${(v.items || []).length} 张]`)
        if (type === 'quick_entry') return h('div', { class: 'pv-entry' }, `[金刚位 ${v.cols || 4} 列，${(v.items || []).length} 项]`)
        if (type === 'product_grid') return h('div', { class: 'pv-grid' }, `[${v.title || '商品网格'}]`)
        if (type === 'product_swiper') return h('div', { class: 'pv-grid' }, `[${v.title || '商品横滑'}]`)
        if (type === 'seckill_section') return h('div', { class: 'pv-flash' }, `⚡ ${v.title || '限时秒杀'}`)
        if (type === 'group_buy_section') return h('div', { class: 'pv-group' }, `👥 ${v.title || '拼团'}`)
        if (type === 'coupon_grid') return h('div', { class: 'pv-coupon' }, `🎫 ${(v.coupon_ids || []).length} 张优惠券`)
        if (type === 'image') return v.src
          ? h('img', { src: v.src, style: 'width:100%;max-height:200px' })
          : h('div', { class: 'pv-img-empty' }, '[未设置图片]')
        if (type === 'text') return h('div', { class: 'pv-text' }, v.text || '...')
        if (type === 'divider') return h('div', { class: 'pv-divider' })
        return null
      }
    },
  }
}

// ============ 属性编辑器 ============
function propsEditor(type) {
  return {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    setup(p, { emit }) {
      const v = computed({
        get: () => p.modelValue || {},
        set: (nv) => emit('update:modelValue', nv),
      })
      const upd = (k, val) => emit('update:modelValue', { ...v.value, [k]: val })

      return () => {
        switch (type) {
          case 'banner':
            return h('div', null, [
              h('label', null, '高度 (px)'),
              h(ElInputNumber, {
                modelValue: v.value.height,
                'onUpdate:modelValue': (val) => upd('height', val),
                min: 100, max: 400, style: 'display:block',
              }),
              h('div', { style: 'margin-top:10px' }, '轮播条目 (JSON)'),
              h(ElInput, {
                modelValue: JSON.stringify(v.value.items || [], null, 2),
                'onUpdate:modelValue': (val) => { try { upd('items', JSON.parse(val)) } catch {} },
                type: 'textarea', rows: 6,
                placeholder: '[{"image":"https://...","link":"/product/123"}]',
              }),
            ])
          case 'quick_entry':
            return h('div', null, [
              h('label', null, '列数'),
              h(ElInputNumber, {
                modelValue: v.value.cols, 'onUpdate:modelValue': (val) => upd('cols', val),
                min: 3, max: 5, style: 'display:block',
              }),
              h('div', { style: 'margin-top:10px' }, '入口 (JSON)'),
              h(ElInput, {
                modelValue: JSON.stringify(v.value.items || [], null, 2),
                'onUpdate:modelValue': (val) => { try { upd('items', JSON.parse(val)) } catch {} },
                type: 'textarea', rows: 6,
                placeholder: '[{"name":"分类","icon":"...","link":"/category/1"}]',
              }),
            ])
          case 'product_grid':
          case 'product_swiper':
            return h('div', null, [
              h('label', null, '标题'),
              h(ElInput, {
                modelValue: v.value.title, 'onUpdate:modelValue': (val) => upd('title', val),
              }),
              h('label', { style: 'display:block;margin-top:10px' }, '数据来源'),
              h(ElRadioGroup, {
                modelValue: v.value.source, 'onUpdate:modelValue': (val) => upd('source', val),
              }, () => [
                h(ElRadio, { label: 'manual' }, () => '手动选商品'),
                h(ElRadio, { label: 'auto' }, () => '自动按规则'),
              ]),
              v.value.source === 'manual'
                ? h(ElInput, {
                    modelValue: (v.value.product_ids || []).join(','),
                    'onUpdate:modelValue': (val) => upd('product_ids', val.split(',').map(x => +x.trim()).filter(Boolean)),
                    placeholder: '商品 ID，逗号分隔',
                  })
                : h('div', null, [
                    h(ElSelect, {
                      modelValue: v.value.query?.sort || 'newest',
                      'onUpdate:modelValue': (val) => upd('query', { ...(v.value.query || {}), sort: val }),
                    }, () => [
                      h(ElOption, { label: '最新', value: 'newest' }),
                      h(ElOption, { label: '销量', value: 'sales_desc' }),
                      h(ElOption, { label: '价格升序', value: 'price_asc' }),
                    ]),
                    h(ElInputNumber, {
                      modelValue: v.value.query?.limit || 8,
                      'onUpdate:modelValue': (val) => upd('query', { ...(v.value.query || {}), limit: val }),
                      min: 1, max: 30,
                    }),
                  ]),
            ])
          case 'seckill_section':
          case 'group_buy_section':
            return h(ElInput, {
              modelValue: v.value.title, 'onUpdate:modelValue': (val) => upd('title', val),
              placeholder: '标题',
            })
          case 'coupon_grid':
            return h(ElInput, {
              modelValue: (v.value.coupon_ids || []).join(','),
              'onUpdate:modelValue': (val) => upd('coupon_ids', val.split(',').map(x => +x.trim()).filter(Boolean)),
              placeholder: '优惠券 ID，逗号分隔',
            })
          case 'image':
            return h('div', null, [
              h('label', null, '图片 URL'),
              h(ElInput, {
                modelValue: v.value.src, 'onUpdate:modelValue': (val) => upd('src', val),
              }),
              h('label', { style: 'display:block;margin-top:10px' }, '跳转链接'),
              h(ElInput, {
                modelValue: v.value.link, 'onUpdate:modelValue': (val) => upd('link', val),
                placeholder: '/product/123 或 https://...',
              }),
            ])
          case 'text':
            return h(ElInput, {
              modelValue: v.value.text, 'onUpdate:modelValue': (val) => upd('text', val),
              type: 'textarea', rows: 4,
            })
          default:
            return h('div', { style: 'color:#999' }, '此组件无配置')
        }
      }
    },
  }
}

// ============ 数据加载/保存 ============
async function load() {
  const r = await request.get('/merchant/shop-pages/home')
  if (r && typeof r === 'object') {
    page.value = (r.data && typeof r.data === 'object' && !Array.isArray(r.data)) ? r.data : r
  }
}

async function save(publish = false) {
  saving.value = true
  try {
    if (page.value.id) {
      await request.put(`/merchant/shop-pages/${page.value.id}`, page.value)
    } else {
      const r = await request.post('/merchant/shop-pages', { ...page.value, type: 'home' })
      page.value.id = pickId(r)
    }
    if (publish) await request.post(`/merchant/shop-pages/${page.value.id}/publish`)
    ElMessage.success(publish ? '已发布' : '已保存草稿')
  } catch (e) { ElMessage.error(e.message || '保存失败') }
  finally { saving.value = false }
}

async function resetToTemplate() {
  await ElMessageBox.confirm('重置为默认模板会丢失当前编辑内容，确认？', '提示', { type: 'warning' })
  page.value.blocks = [
    { type: 'banner', props: defaultProps('banner') },
    { type: 'quick_entry', props: defaultProps('quick_entry') },
    { type: 'seckill_section', props: defaultProps('seckill_section') },
    { type: 'product_grid', props: defaultProps('product_grid') },
  ]
  selectedIdx.value = null
}

onMounted(load)
</script>
<style scoped>
.decor-page { display: flex; flex-direction: column; height: calc(100vh - 92px); background: #fff; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 2px rgba(0,21,41,0.04), 0 4px 16px rgba(0,21,41,0.04); }
.toolbar { display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; background: #fff; border-bottom: 1px solid #ebeef5; }
.toolbar strong { font-size: 15px; color: #1f2d3d; margin-left: 8px; }
.decor-body { flex: 1; display: grid; grid-template-columns: 240px 1fr 320px; gap: 0; overflow: hidden; }

.palette { background: #fafbfc; border-right: 1px solid #ebeef5; padding: 14px; overflow-y: auto; }
.palette h4 { margin: 0 0 12px; font-size: 13px; color: #4c5563; font-weight: 600; }
.palette-item {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 14px; margin-bottom: 8px;
  background: #fff; border-radius: 8px; cursor: grab;
  border: 1px dashed #ebeef5; font-size: 13px; color: #4c5563;
  transition: all 0.2s;
}
.palette-item:hover { background: #ecf5ff; border-color: #409eff; color: #409eff; transform: translateX(2px); }
.palette-item:active { cursor: grabbing; }

.preview-frame { display: flex; justify-content: center; align-items: flex-start; padding: 24px; overflow-y: auto; background: #f3f5f9; }
.phone { width: 375px; min-height: 600px; background: #fff; border: 12px solid #1f2d3d; border-radius: 28px; box-shadow: 0 14px 40px rgba(0,0,0,0.25); overflow: hidden; position: relative; }
.canvas { min-height: 580px; padding: 8px; }
.empty-hint { text-align: center; color: #aaa; padding: 80px 0; font-size: 13px; }
.block {
  position: relative; margin-bottom: 8px; padding: 8px;
  border: 1px dashed #e0e0e0; border-radius: 4px; cursor: pointer;
}
.block:hover { border-color: #409eff; }
.block.active { border: 2px solid #409eff; background: #ecf5ff; }
.block-toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
.block-label { font-size: 11px; color: #999; }

.pv-banner, .pv-entry, .pv-grid, .pv-flash, .pv-group, .pv-coupon, .pv-img-empty {
  background: #f5f7fa; padding: 14px; border-radius: 6px; text-align: center; color: #666; font-size: 13px;
}
.pv-flash { background: linear-gradient(90deg, #ff5252, #ee0a24); color: #fff; }
.pv-group { background: #ff8800; color: #fff; }
.pv-text { padding: 8px; font-size: 14px; }
.pv-divider { height: 8px; background: #f5f5f5; }

.props-panel { background: #fafbfc; border-left: 1px solid #ebeef5; padding: 16px; overflow-y: auto; }
.props-panel h4 { margin: 0 0 12px; font-size: 13px; color: #4c5563; font-weight: 600; }
.props-form label { display: block; font-size: 12px; color: #4c5563; margin-bottom: 4px; font-weight: 500; }
</style>
