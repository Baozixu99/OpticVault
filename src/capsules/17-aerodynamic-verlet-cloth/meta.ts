import type { Meta } from '../types'
export default {
  id: 'aerodynamic-verlet-cloth',
  component: 'AerodynamicVerletCloth',
  order: 17,
  size: '2x1',
  category: 'physics',
  engine: 'Canvas 2D',
  title: { zh: '风洞柔体丝绸网格', en: 'Aerodynamic Verlet Cloth' },
  description: {
    zh: '沿导流杆固定的丝绸受阵风作用，在经纬交织处反射出流动的光。',
    en: 'A fixed spar anchors the silk as gusts ripple through its warp and weft.',
  },
  hint: {
    zh: '按住任意自由节点拉扯，松开观察驻波',
    en: 'Pull a free node, then release to watch standing waves.',
  },
  principle: {
    zh: '45 × 22 个质点采用 Verlet 积分，每步交替七轮投影结构、剪切与弯曲约束。移动的三维 Perlin 风场掀起褶皱，经纬切向量的叉积给出各面法线，再分别计算两方向的光泽。',
    en: 'A 45 × 22 Verlet mesh solves structural, shear and bending constraints in seven alternating sweeps per step. Advected 3D Perlin turbulence folds the silk. Cross products give the surface normals for anisotropic highlights.',
  },
  controls: {
    wind: {
      label: { zh: '风速', en: 'Wind speed' },
      type: 'number',
      default: 1,
      min: 0.3,
      max: 1.8,
      step: 0.05,
    },
    turbulence: {
      label: { zh: '湍流', en: 'Turbulence' },
      type: 'number',
      default: 1,
      min: 0,
      max: 2,
      step: 0.05,
    },
    damping: {
      label: { zh: '空气阻尼', en: 'Air drag' },
      type: 'number',
      default: 1.1,
      min: 0.4,
      max: 3,
      step: 0.05,
    },
    hue: {
      label: { zh: '织物色相', en: 'Fabric hue' },
      type: 'number',
      default: 188,
      min: 0,
      max: 360,
      step: 1,
    },
    gloss: {
      label: { zh: '光泽强度', en: 'Sheen' },
      type: 'number',
      default: 0.8,
      min: 0,
      max: 1.5,
      step: 0.05,
    },
    threads: { label: { zh: '经纬网格', en: 'Thread grid' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '虹彩丝绸', en: 'Iridescent silk' },
      params: { wind: 1, turbulence: 1, damping: 1.1, hue: 188, gloss: 0.8, threads: true },
    },
    {
      name: { zh: '极光缎带', en: 'Aurora satin' },
      params: { wind: 0.7, turbulence: 0.52, damping: 1.8, hue: 132, gloss: 1.2, threads: false },
    },
    {
      name: { zh: '烈焰阵风', en: 'Ember gusts' },
      params: { wind: 1.35, turbulence: 1.6, damping: 0.95, hue: 297, gloss: 0.95, threads: true },
    },
  ],
} satisfies Meta
