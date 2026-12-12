import type { Meta } from '../types'

export default {
  id: 'crystal-prism-injector',
  component: 'CrystalPrismInjector',
  order: 8,
  size: '2x2',
  category: 'spatial',
  engine: 'Three.js',
  title: { zh: '多模态融合棱镜', en: 'Crystal Prism Injector' },
  description: {
    zh: '向旋转棱镜内的八个领域注入信号，观察事件星云与关联细丝。',
    en: 'Inject a signal into any of eight domains and inspect their interlinked event clouds.',
  },
  principle: {
    zh: '八个领域各含 24 个实例化事件。棱镜晶面根据视线折射着色。扫描卡左端反投影到发射平面，光束逐帧锁定旋转节点，命中后沿入射方向扩展冲击环并推动事件星云。近距离观察时晶面淡出，事件按径向展开。',
    en: 'Each of eight domains contains 24 instanced events. Refracted eye rays shade the facets. The emitter is back-projected from the card into world space, targeting a rotating anchor every frame. Impact releases a spherical pressure front, directional rings and damped recoil in the local cloud. Close inspection fades the shell and pushes events apart radially.',
  },
  hint: {
    zh: '拖动旋转，点击扫描卡或节点发射，Ctrl / ⌘ + 滚轮穿透。',
    en: 'Drag to rotate, tap the card or a node to fire, Ctrl / ⌘ + wheel to enter.',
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
      min: -0.75,
      max: 0.75,
      step: 0.01,
      default: 0.23,
    },
    autoScan: { label: { zh: '自动扫描', en: 'Auto scan' }, type: 'boolean', default: true },
    scanTime: {
      label: { zh: '扫描周期（秒）', en: 'Scan period (s)' },
      type: 'number',
      min: 2,
      max: 10,
      step: 0.1,
      default: 3.8,
    },
    spread: {
      label: { zh: '星云斥力', en: 'Cloud repulsion' },
      type: 'number',
      min: 0.05,
      max: 2,
      step: 0.01,
      default: 1.32,
    },
    facets: {
      label: { zh: '晶面浓度', en: 'Facet density' },
      type: 'number',
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.47,
    },
    coreColor: { label: { zh: '晶体色彩', en: 'Prism tint' }, type: 'color', default: '#456eff' },
  },
  presets: [
    {
      name: { zh: '光谱', en: 'Spectrum' },
      params: {
        zoom: 1,
        spin: 0.23,
        autoScan: true,
        scanTime: 3.8,
        spread: 1.32,
        facets: 0.47,
        coreColor: '#456eff',
      },
    },
    {
      name: { zh: '紫晶', en: 'Amethyst' },
      params: {
        zoom: 1,
        spin: -0.38,
        autoScan: true,
        scanTime: 2.3,
        spread: 1.54,
        facets: 0.68,
        coreColor: '#702ae5',
      },
    },
    {
      name: { zh: '星云', en: 'Nebula' },
      params: {
        zoom: 3,
        spin: 0.08,
        autoScan: false,
        scanTime: 5.2,
        spread: 1.76,
        facets: 0.3,
        coreColor: '#04a88a',
      },
    },
  ],
  data: [
    { label: 'Audio', strength: 0.82 },
    { label: 'Vision', strength: 0.91 },
    { label: 'Spatial', strength: 0.69 },
    { label: 'Text', strength: 0.74 },
    { label: 'Agent', strength: 0.97 },
    { label: 'Motion', strength: 0.72 },
    { label: 'Reason', strength: 0.93 },
    { label: 'Sensor', strength: 0.73 },
  ],
  dataType: '{ label: string; strength: number }[] (8 domains)',
  validate: (value) =>
    Array.isArray(value) &&
    value.length === 8 &&
    value.every(
      (v) =>
        v &&
        typeof v.label === 'string' &&
        v.label.trim() &&
        v.label.length <= 32 &&
        Number.isFinite(v.strength) &&
        v.strength >= 0 &&
        v.strength <= 1,
    ),
  action: { zh: '发射融合光束', en: 'Inject beam' },
} satisfies Meta
