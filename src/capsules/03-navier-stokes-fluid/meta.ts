import type { Meta } from '../types'

export default {
  id: 'navier-stokes-fluid',
  component: 'NavierStokesFluid',
  order: 3,
  size: '1x1',
  category: 'field',
  engine: 'WebGL2',
  title: { zh: '欧拉网格流体风洞', en: 'Fluid Wind Tunnel' },
  description: {
    zh: '双螺旋喷嘴向风洞注入三色染料，指尖的方向和速度决定涡流的形状。',
    en: 'Twin spiraling jets release three dyes. Direct their flow with the speed and direction of a gesture.',
  },
  principle: {
    zh: '半拉格朗日中点回溯平流速度与染料，涡度约束恢复细涡。18 次雅可比迭代后减去压强梯度。逐个检查浮点帧缓冲，必要时切换到 RGBA16F、定点编码 RGBA8 或 CPU 网格。浅色用比尔–朗伯吸收，暗色呈现等离子辉光。',
    en: 'Semi-Lagrangian midpoint transport advects momentum and dye. Vorticity confinement recovers small eddies and 18 Jacobi steps solve the pressure projection. GPU allocations fall back to RGBA16F, packed RGBA8 or a CPU grid. The ink uses Beer–Lambert transmission or emits plasma in the dark.',
  },
  hint: { zh: '划动注入染料与动量', en: 'Sweep to inject dye and momentum' },
  controls: {
    vorticity: {
      label: { zh: '涡度约束', en: 'Vorticity' },
      type: 'number',
      min: 0,
      max: 55,
      step: 0.5,
      default: 11,
    },
    jetSpeed: {
      label: { zh: '喷射速度', en: 'Jet speed' },
      type: 'number',
      min: 0.2,
      max: 2,
      step: 0.05,
      default: 1,
    },
    persistence: {
      label: { zh: '染料半衰期', en: 'Dye half-life (s)' },
      type: 'number',
      min: 0.3,
      max: 3,
      step: 0.05,
      default: 1.3,
    },
    radius: {
      label: { zh: '指尖半径', en: 'Brush radius' },
      type: 'number',
      min: 0.02,
      max: 0.18,
      step: 0.005,
      default: 0.075,
    },
    jets: { label: { zh: '双螺旋喷嘴', en: 'Twin jets' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '双螺旋', en: 'Double spiral' },
      params: { vorticity: 11, jetSpeed: 1, persistence: 1.3, radius: 0.075, jets: true },
    },
    {
      name: { zh: '湍流', en: 'Turbulence' },
      params: { vorticity: 43, jetSpeed: 1.55, persistence: 0.8, radius: 0.05, jets: true },
    },
    {
      name: { zh: '水彩', en: 'Wash' },
      params: { vorticity: 5, jetSpeed: 0.55, persistence: 1.95, radius: 0.12, jets: true },
    },
  ],
} satisfies Meta
