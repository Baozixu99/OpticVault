import type { Meta } from '../types'

export default {
  id: 'cross-domain-ipc-ring',
  component: 'CrossDomainIpcRing',
  order: 24,
  size: '2x2',
  engine: 'Three.js',
  category: 'spatial',
  title: { zh: '跨域共享内存与门铃中断', en: 'Cross-Domain IPC Rings' },
  description: {
    zh: '四核通用域通过共享内存中的无锁环形队列向实时核投递指令。向数据环注入洪泛流量，观察独立实时环的门铃脉冲和 P99 往返时延。',
    en: 'A four-core Rich OS cluster and an RTOS core exchange messages via two lock-free rings in shared memory. Flood the data ring and track MMIO interrupts and P99 round-trip time on the control ring.',
  },
  principle: {
    zh: '离散时钟仿真用两个无锁环分别承载实时指令和双端 DMA 描述符。先写槽再发布 atomic_head，应答后推进 atomic_tail。内环按水位扩大批量，满载时对两端施加背压。外环独占中断时隙。P99 取最近 128 次模拟往返的第 99 百分位。JSON 每环可设 12–64 个槽和 1–16 µs 的传输时间。',
    en: 'Two simulated lock-free rings carry RT commands and DMA descriptors from both ends. A producer publishes atomic_head after writing each slot. Acknowledgement advances atomic_tail. The inner ring increases batch size at high occupancy and backpressures both senders when full. The outer ring has dedicated interrupt slots. P99 uses the last 128 simulated round trips. JSON accepts 12–64 slots and 1–16 µs transit time per ring.',
  },
  hint: {
    zh: '拖动环视，Ctrl / ⌘ + 滚轮缩放，单击触发实时门铃。',
    en: 'Drag to orbit. Ctrl / ⌘ + wheel zooms. Click to trigger an RT doorbell.',
  },
  controls: {
    zoom: {
      label: { zh: '镜头倍率', en: 'Magnification' },
      type: 'number',
      min: 0.8,
      max: 1.8,
      step: 0.1,
      default: 1,
    },
    rtPeriod: {
      label: { zh: '实时周期 (µs)', en: 'RT period (µs)' },
      type: 'number',
      min: 2,
      max: 8,
      step: 1,
      default: 4,
    },
    bulkRate: {
      label: { zh: '数据速率 (包/µs)', en: 'Data rate (pkt/µs)' },
      type: 'number',
      min: 0.4,
      max: 2,
      step: 0.1,
      default: 1,
    },
    flood: {
      label: { zh: '注入双端背景洪泛流量', en: 'Dual Background Flood' },
      type: 'boolean',
      default: false,
    },
  },
  presets: [
    { name: { zh: '双环稳态', en: 'Steady' }, params: { zoom: 1, rtPeriod: 4, bulkRate: 1, flood: false } },
    { name: { zh: '双端洪泛', en: 'Flood' }, params: { zoom: 1, rtPeriod: 4, bulkRate: 1.8, flood: true } },
    {
      name: { zh: '实时特写', en: 'RT detail' },
      params: { zoom: 1.6, rtPeriod: 2, bulkRate: 0.5, flood: false },
    },
  ],
  action: { zh: '触发紧急实时门铃', en: 'Trigger RT Doorbell' },
  data: [
    { lane: 'rt', slots: 32, transitUs: 4 },
    { lane: 'bulk', slots: 24, transitUs: 8 },
  ],
  dataType: "{lane:'rt' | 'bulk', slots:number, transitUs:number}[]",
  validate: (a) =>
    Array.isArray(a) &&
    a.length === 2 &&
    a.every(
      (row) =>
        row &&
        (row.lane === 'rt' || row.lane === 'bulk') &&
        Number.isInteger(row.slots) &&
        row.slots >= 12 &&
        row.slots <= 64 &&
        Number.isFinite(row.transitUs) &&
        row.transitUs >= 1 &&
        row.transitUs <= 16,
    ) &&
    a[0].lane !== a[1].lane,
} satisfies Meta
