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
    zh: '对比各通道的历史采样和最新读数，观察扫描高光。',
    en: 'Compare each channel’s historical samples with its latest reading.',
  },
  hint: {
    zh: '悬停放大指标，编辑数据或刷新脉冲',
    en: 'Hover to magnify a channel, edit its data or refresh the pulse.',
  },
  principle: {
    zh: '分通道保存最近 52 个样本，每组最右侧显示最新读数。以每路采样为弹簧平衡点，通过阻尼积分平滑数值。时序柱的高光沿圆柱截面偏移，滤镜与内外两层玻璃套管模拟反射和透射。',
    en: 'Each channel keeps up to 52 samples. Its rightmost bar follows the latest value with a damped spring. Offset specular bands across the columns, filtered halos and inset glass sleeves model reflection and transmission.',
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
    {
      label: 'GPU',
      value: 84,
      change: 8.2,
      color: '#2563eb',
      history: [
        36, 50, 62, 51, 38, 46, 71, 66, 48, 31, 42, 78, 89, 73, 47, 56, 62, 76, 90, 83, 66, 49, 65, 80,
      ],
    },
    {
      label: 'NPU',
      value: 68,
      change: 4.7,
      color: '#8545f6',
      history: [
        61, 78, 88, 72, 54, 64, 57, 48, 40, 48, 62, 80, 74, 59, 52, 71, 84, 78, 64, 40, 27, 36, 49, 63,
      ],
    },
    {
      label: 'RAM',
      value: 57,
      change: -2.4,
      color: '#06a39d',
      history: [
        39, 56, 78, 84, 63, 55, 28, 24, 35, 52, 71, 49, 34, 53, 62, 48, 35, 40, 72, 82, 68, 55, 45, 51,
      ],
    },
  ],
  dataType: '{ label: string; value: number; change: number; color: string; history?: number[] }[]',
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
        Math.abs(row.change) <= 100 &&
        (row.history === undefined ||
          (Array.isArray(row.history) &&
            row.history.length <= 51 &&
            row.history.every(
              (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100,
            ))),
    ),
  action: { zh: '随机脉冲刷新', en: 'Refresh pulse' },
} satisfies Meta
