import type { Meta } from '../types'

export default {
  id: 'fabrik-verlet-tentacle',
  component: 'FabrikVerletTentacle',
  order: 10,
  size: '2x1',
  category: 'physics',
  engine: 'Canvas 2D',
  title: { zh: 'FABRIK 机械臂与柔体丝带', en: 'FABRIK Arm & Verlet Silk' },
  description: {
    zh: '多关节机械臂追踪指针，六条柔性丝带在关节急停后继续甩动。',
    en: 'An articulated arm chases the pointer while six silk ribbons retain momentum through sudden stops.',
  },
  principle: {
    zh: 'FABRIK 在末端和基座之间双向迭代，逐节恢复长度并限制转角。轴承弧指示转角。120 Hz 韦尔莱积分和九轮约束松弛让渐轻的丝带在机械臂急停后继续甩动，光迹记录真实的末端位置。',
    en: 'FABRIK alternates tip and base constraints while preserving link lengths and limiting each bend. Bearing arcs show relative rotation. The tapered silk uses 120 Hz Verlet steps with nine mass-weighted relaxation passes. Its trace records actual tip positions after the arm stops.',
  },
  hint: {
    zh: '移动指针引导末端，急停观察鞭梢效应',
    en: 'Guide the tip, then stop abruptly to see the ribbons whip.',
  },
  controls: {
    links: { label: { zh: '骨节数', en: 'Links' }, type: 'number', min: 8, max: 12, step: 1, default: 10 },
    bendLimit: {
      label: { zh: '最大弯折角 (°)', en: 'Bend limit (°)' },
      type: 'number',
      min: 26,
      max: 96,
      step: 1,
      default: 54,
    },
    gravity: {
      label: { zh: '重力系数', en: 'Gravity' },
      type: 'number',
      min: 0,
      max: 2,
      step: 0.01,
      default: 0.73,
    },
    wind: {
      label: { zh: '横向风力', en: 'Crosswind' },
      type: 'number',
      min: -1.5,
      max: 1.5,
      step: 0.01,
      default: 0.72,
    },
    tracking: {
      label: { zh: '追踪响应', en: 'Tracking rate' },
      type: 'number',
      min: 2,
      max: 20,
      step: 0.1,
      default: 9,
    },
    showPath: { label: { zh: '利萨如轨迹', en: 'Lissajous path' }, type: 'boolean', default: false },
  },
  presets: [
    {
      name: { zh: '柔性巡航', en: 'Cruise' },
      params: { links: 10, bendLimit: 54, gravity: 0.73, wind: 0.72, tracking: 9, showPath: false },
    },
    {
      name: { zh: '逆风', en: 'Upwind' },
      params: { links: 12, bendLimit: 75, gravity: 0.38, wind: -1.24, tracking: 15, showPath: false },
    },
    {
      name: { zh: '轨迹分析', en: 'Trace' },
      params: { links: 8, bendLimit: 44, gravity: 1.2, wind: 0.32, tracking: 6, showPath: true },
    },
  ],
} satisfies Meta
