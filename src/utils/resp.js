/*
 * 响应取值助手
 *
 * request.js 的响应拦截器已经把后端 { code, message, data } 里的 data 直接 return，
 * 所以业务里 `const r = await request.get(...)` 拿到的 r 就是 data 本身。
 *
 * 但后端不同接口的 data 形态不统一，可能是：
 *   - Laravel 分页：{ data: [...], total, current_page, ... }
 *   - 自定义分页：{ list: [...], pagination: { total } }
 *   - 直接数组：  [...]
 *   - 单对象：    { id, ... }
 *
 * 这里统一兜底，避免各页面写死某一种 r.data?.list 导致列表恒为空 / total 恒为 0。
 */

// 从任意分页/列表响应里取出数组
export function pickList(r) {
  if (Array.isArray(r)) return r;
  if (!r || typeof r !== 'object') return [];
  if (Array.isArray(r.list)) return r.list;
  if (Array.isArray(r.data)) return r.data;
  if (Array.isArray(r.items)) return r.items;
  // 再深一层（极少数 { data: { list: [] } } 形态）
  if (r.data && typeof r.data === 'object') {
    if (Array.isArray(r.data.list)) return r.data.list;
    if (Array.isArray(r.data.data)) return r.data.data;
  }
  return [];
}

// 从任意分页响应里取出总数
export function pickTotal(r, fallback = 0) {
  if (!r || typeof r !== 'object') return fallback;
  if (typeof r.total === 'number') return r.total;
  if (r.pagination && typeof r.pagination.total === 'number') return r.pagination.total;
  if (r.meta && typeof r.meta.total === 'number') return r.meta.total;
  if (r.data && typeof r.data === 'object' && typeof r.data.total === 'number') return r.data.total;
  return fallback;
}

// 从写操作响应里取出新建对象的 id（兼容直接对象 / { data: {...} } 两种）
export function pickId(r) {
  return r?.id ?? r?.data?.id ?? null;
}
