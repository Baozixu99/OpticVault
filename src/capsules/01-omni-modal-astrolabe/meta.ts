import type { Meta } from '../types'

export default {
  id: 'omni-modal-astrolabe',
  component: 'OmniModalAstrolabe',
  order: 1,
  size: '2x2',
  category: 'spatial',
  engine: 'Three.js',
  title: { zh: '多模态感官轨道仪', en: 'Multimodal Astrolabe' },
  description: {
    zh: '五条轨道环绕融合核，放大后可查看各模态的平均信号强度。',
    en: 'Five channels orbit the fusion core. Enter the core to inspect each channel’s mean signal strength.',
  },
  principle: {
    zh: '在独立倾斜的极坐标带上采样声波、视频帧、位姿、词元与智能体事件。二次贝塞尔光束逐帧锁定旋转中的节点，晶面按视线折射和菲涅尔项着色。',
    en: 'Polar strips at five inclinations encode sound, frames, poses, tokens and agents. A quadratic Bézier beam follows a moving node each frame. Refracted view rays and Fresnel reflectance shade the facets.',
  },
  hint: {
    zh: '拖动旋转，点击节点发射信号，Ctrl / ⌘ + 滚轮缩放。',
    en: 'Drag to rotate, select a node to inject, Ctrl / ⌘ + wheel to zoom.',
  },
  controls: {
    zoom: {
      label: { zh: '镜头层级', en: 'Zoom level' },
      type: 'number',
      min: 1,
      max: 3,
      step: 1,
      default: 1,
    },
    spin: {
      label: { zh: '自转角速度', en: 'Spin (rad/s)' },
      type: 'number',
      min: -0.4,
      max: 0.4,
      step: 0.005,
      default: 0.055,
    },
    amplitude: {
      label: { zh: '声波振幅', en: 'Wave amplitude' },
      type: 'number',
      min: 0,
      max: 1.7,
      step: 0.01,
      default: 1,
    },
    facets: {
      label: { zh: '晶面浓度', en: 'Facet density' },
      type: 'number',
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.67,
    },
    coreColor: { label: { zh: '融合核色彩', en: 'Core tint' }, type: 'color', default: '#346bff' },
  },
  presets: [
    {
      name: { zh: '天穹', en: 'Azure' },
      params: { zoom: 1, spin: 0.055, amplitude: 1, facets: 0.67, coreColor: '#346bff' },
    },
    {
      name: { zh: '共振', en: 'Resonance' },
      params: { zoom: 1, spin: -0.14, amplitude: 1.66, facets: 0.9, coreColor: '#792bee' },
    },
    {
      name: { zh: '近场', en: 'Near field' },
      params: { zoom: 2, spin: 0.02, amplitude: 0.54, facets: 0.38, coreColor: '#099c84' },
    },
  ],
  data: [
    { label: 'Vox 01', track: 'audio', strength: 0.9 },
    { label: 'Frame 02', track: 'video', strength: 0.91 },
    { label: 'Pose 03', track: 'spatial', strength: 0.84 },
    { label: 'Token 04', track: 'text', strength: 0.82 },
    { label: 'Agent 05', track: 'agent', strength: 0.97 },
    { label: 'Wave 06', track: 'audio', strength: 0.56 },
    { label: 'Frame 07', track: 'video', strength: 0.7 },
    { label: 'Map 08', track: 'spatial', strength: 0.54 },
    { label: 'OCR 09', track: 'text', strength: 0.65 },
    { label: 'Agent 10', track: 'agent', strength: 0.72 },
  ],
  dataType: "{ label: string; track: 'audio' | 'video' | 'spatial' | 'text' | 'agent'; strength: number }[]",
  validate: (value) =>
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= 100 &&
    value.every(
      (v) =>
        v &&
        typeof v.label === 'string' &&
        v.label.trim() &&
        v.label.length <= 48 &&
        ['audio', 'video', 'spatial', 'text', 'agent'].includes(v.track) &&
        Number.isFinite(v.strength) &&
        v.strength >= 0 &&
        v.strength <= 1,
    ),
  action: { zh: '发射新信号光束', en: 'Inject signal' },
} satisfies Meta
