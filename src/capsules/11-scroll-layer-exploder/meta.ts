import type { Meta } from '../types'
export default {
  id: 'scroll-layer-exploder',
  component: 'ScrollLayerExploder',
  order: 11,
  size: '2x2',
  engine: 'Three.js',
  category: 'spatial',
  title: { zh: '光电异构架构拆解', en: 'Photonic Stack Explorer' },
  description: {
    zh: '沿垂直标尺拆开五层计算模组，追踪穿过微透镜、波导、开关、存储与硅基底座的光子。',
    en: 'Scrub through a five-layer compute module and trace optical pulses from the lens array to the silicon base.',
  },
  principle: {
    zh: '阻尼插值控制层间距，菲涅尔反射和吸收系数塑造微透镜。每条光柱独立传播脉冲，投影引线随板角移动。铭牌显示可替换的吞吐与时延样本。',
    en: 'Damped offsets separate the dies. Fresnel reflection and absorption shape the lenses. Each interconnect carries an independent pulse, with projected callouts for editable throughput and latency samples.',
  },
  hint: {
    zh: '拖动右侧标尺或按住 Ctrl / ⌘ 滚轮拆解，聚焦标尺后可用方向键调整。',
    en: 'Drag the right ruler or use Ctrl / ⌘ + wheel. Focus the ruler to scrub with arrow keys.',
  },
  controls: {
    progress: {
      label: { zh: '拆解进度', en: 'Separation' },
      type: 'number',
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.8,
    },
    speed: {
      label: { zh: '脉冲速率', en: 'Pulse speed' },
      type: 'number',
      min: 0.15,
      max: 3,
      step: 0.05,
      default: 1,
    },
    angle: {
      label: { zh: '俯视角 (°)', en: 'Elevation (°)' },
      type: 'number',
      min: 12,
      max: 47,
      step: 1,
      default: 22,
    },
    breathe: { label: { zh: '呼吸巡航', en: 'Breathing motion' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '光子互连', en: 'Photon links' },
      params: { progress: 0.8, speed: 1, angle: 22, breathe: true },
    },
    {
      name: { zh: '封装透视', en: 'Package' },
      params: { progress: 0, speed: 0.5, angle: 39, breathe: false },
    },
    {
      name: { zh: '全链路', en: 'Full stack' },
      params: { progress: 1, speed: 2.2, angle: 16, breathe: false },
    },
  ],
  data: [
    { name: '微透镜阵列', nameEn: 'Microlens', throughput: '9.6 Tb/s', latency: '0.2 ns' },
    { name: '神经波导', nameEn: 'Waveguide', throughput: '8.0 Tb/s', latency: '0.8 ns' },
    { name: '交叉矩阵', nameEn: 'Crossbar', throughput: '6.4 Tb/s', latency: '1.3 ns' },
    { name: '堆叠存储', nameEn: 'HBM', throughput: '4.8 Tb/s', latency: '12 ns' },
    { name: '硅基互连', nameEn: 'Interposer', throughput: '2.4 Tb/s', latency: '3.1 ns' },
  ],
  dataType: '{name: string, nameEn?: string, throughput: string, latency: string}[]',
  validate: (a) =>
    Array.isArray(a) &&
    a.length === 5 &&
    a.every(
      (o) =>
        o &&
        [o.name, o.nameEn ?? o.name, o.throughput, o.latency].every(
          (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 42,
        ),
    ),
} satisfies Meta
