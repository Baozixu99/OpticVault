import type { Meta } from '../types'
export default {
  id: 'liquid-glass-metrics',
  order: 4,
  component: 'LiquidGlassMetrics',
  size: '1x1',
  category: 'optics',
  engine: 'SVG + Canvas',
  title: { zh: '液态玻璃数据舱', en: 'Liquid Glass Metrics' },
  description: {
    zh: '观察三路算力指标和不同频率的脉冲。',
    en: 'Track compute load across three channels of a live pulse chart.',
  },
  hint: {
    zh: '悬停放大指标，编辑数据或刷新脉冲',
    en: 'Hover to magnify a channel, edit its data or refresh the pulse.',
  },
  principle: {
    zh: '以每路采样为弹簧平衡点，通过阻尼积分平滑数值。时序柱的高光沿圆柱截面偏移，滤镜与内外两层玻璃套管模拟反射和透射。',
    en: 'Damped springs follow input samples. Offset specular bands across the columns, filtered halos and inset glass sleeves model reflection and transmission.',
  },
  controls: {
    frequency: {
      type: 'number',
      label: { zh: '脉冲频率', en: 'Pulse rate' },
      min: 0.1,
      max: 3,
      step: 0.05,
      default: 1,
    },
    stiffness: {
      type: 'number',
      label: { zh: '弹性系数', en: 'Stiffness' },
      min: 50,
      max: 420,
      step: 5,
      default: 190,
    },
    glow: {
      type: 'number',
      label: { zh: '环境辉光', en: 'Bloom' },
      min: 0,
      max: 1,
      step: 0.05,
      default: 0.65,
    },
    bars: {
      type: 'number',
      label: { zh: '时序采样数', en: 'History samples' },
      min: 12,
      max: 52,
      step: 1,
      default: 26,
    },
  },
  presets: [
    { name: { zh: '光谱', en: 'Spectrum' }, params: { frequency: 1, stiffness: 190, glow: 0.65, bars: 26 } },
    { name: { zh: '细雨', en: 'Drizzle' }, params: { frequency: 1.6, stiffness: 110, glow: 0.4, bars: 44 } },
    {
      name: { zh: '慢脉冲', en: 'Slow pulse' },
      params: { frequency: 0.35, stiffness: 290, glow: 0.95, bars: 18 },
    },
  ],
  data: [
    { label: 'GPU', value: 84, change: 8.2, color: '#2563eb' },
    { label: 'NPU', value: 68, change: 4.7, color: '#8545f6' },
    { label: 'RAM', value: 57, change: -2.4, color: '#06a39d' },
  ],
  dataType: '{ label: string; value: number; change: number; color: string }[]',
  validate: (input) =>
    Array.isArray(input) &&
    input.length > 0 &&
    input.length <= 4 &&
    input.every(
      (row) =>
        row &&
        typeof row.label === 'string' &&
        row.label.trim() &&
        row.label.length <= 16 &&
        typeof row.color === 'string' &&
        /^#[a-f0-9]{6}$/i.test(row.color) &&
        Number.isFinite(row.value) &&
        row.value >= 0 &&
        row.value <= 100 &&
        Number.isFinite(row.change) &&
        Math.abs(row.change) <= 100,
    ),
  action: { zh: '随机脉冲刷新', en: 'Refresh pulse' },
} satisfies Meta
