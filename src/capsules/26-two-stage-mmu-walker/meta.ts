import type { Meta } from '../types'

export default {
  id: 'two-stage-mmu-walker',
  component: 'TwoStageMmuWalker',
  order: 26,
  size: '1x1',
  category: 'optics',
  engine: 'Canvas 2D',
  title: { zh: '两阶段地址翻译与缓存一致性', en: 'Two-Stage MMU Walker' },
  description: {
    zh: '在局部与随机访存间切换，跟踪 TLB 快径、两阶段页表遍历与多核缓存行状态。',
    en: 'Compare local and random access through the TLB, two radix trees and four coherent caches.',
  },
  principle: {
    zh: '两棵三级四叉基数树逐级读取页号的两位，将 GVA 经 GPA 转为 HPA，保留页内偏移。TLB 按最近最少使用顺序淘汰，失效脉冲取消旧回填。顶部显示最近 64 次查询命中率。底部跟踪最近访问的缓存行，读共享与写失效驱动四核 MESI 状态。',
    en: 'Each of two three-level radix trees consumes two page bits per level. GVA maps through GPA to HPA with the offset intact. An LRU TLB reports hits over 64 lookups. Flushes cancel stale fills. Shared reads and invalidating writes drive the four MESI states shown for the most recent cache line.',
  },
  hint: {
    zh: '移动或点击左半区注入局部访存，右半区注入随机跨页访存',
    en: 'Hover or tap the left half for local access, the right for random pages.',
  },
  controls: {
    tlbCapacity: {
      type: 'number',
      min: 2,
      max: 32,
      step: 2,
      default: 8,
      label: { zh: 'TLB 表项数', en: 'TLB entries' },
    },
    workingSet: {
      type: 'number',
      min: 8,
      max: 64,
      step: 4,
      default: 48,
      label: { zh: '工作集页数', en: 'Working set (pages)' },
    },
    locality: {
      type: 'number',
      min: 0,
      max: 100,
      step: 5,
      default: 75,
      label: { zh: '局部访存比例 (%)', en: 'Local access (%)' },
    },
    flushInterval: {
      type: 'number',
      min: 0,
      max: 12,
      step: 1,
      default: 0,
      label: { zh: '失效间隔 (s，0 关闭)', en: 'Flush interval (s, 0 off)' },
    },
  },
  presets: [
    { name: { zh: '混合访问', en: 'Mixed' }, params: {} },
    { name: { zh: '热点常驻', en: 'Hot pages' }, params: { locality: 100, workingSet: 12, tlbCapacity: 16 } },
    {
      name: { zh: '跨页压力', en: 'Page churn' },
      params: { locality: 0, workingSet: 64, tlbCapacity: 4, flushInterval: 4 },
    },
  ],
  action: { zh: '刷新 TLB', en: 'Flush TLB' },
} satisfies Meta
