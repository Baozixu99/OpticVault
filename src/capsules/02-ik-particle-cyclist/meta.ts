import type { Meta } from '../types'

export default {
  id: 'ik-particle-cyclist',
  component: 'IKParticleCyclist',
  order: 2,
  size: '2x1',
  category: 'physics',
  engine: 'Canvas 2D',
  title: { zh: '双骨 IK 粒子骑行', en: 'Particle Cyclist · 2-Bone IK' },
  description: {
    zh: '鹈鹕的双脚紧扣踏板，车轮和羽翼化成数千颗可吹散的粒子。',
    en: 'A cycling pelican built from thousands of particles keeps both feet locked to opposing pedals.',
  },
  principle: {
    zh: '曲柄相差 180°，用余弦定理解出两侧膝关节。路面位移等于轮缘弧长，传动链沿大小齿轮的公切线移动。骨架、羽翼和尾迹采用分层刚度与阻尼，回弹依次放缓。',
    en: 'The law of cosines locates both knees from crank pins offset by 180°. The road follows wheel arc length and the chain slides along common sprocket tangents. Moving-frame springs use separate stiffness and damping for the rigid frame, feather layers and wake.',
  },
  hint: {
    zh: '划过羽翼吹散粒子，开启骨骼观察踏板',
    en: 'Sweep across the feathers. Toggle the rig to inspect the pedals.',
  },
  controls: {
    cadence: {
      label: { zh: '踏频 (rpm)', en: 'Cadence (rpm)' },
      type: 'number',
      min: 12,
      max: 120,
      step: 1,
      default: 62,
    },
    repulsion: {
      label: { zh: '涡旋斥力', en: 'Repulsion' },
      type: 'number',
      min: 0,
      max: 3,
      step: 0.05,
      default: 1,
    },
    recovery: {
      label: { zh: '回弹角频率', en: 'Spring frequency' },
      type: 'number',
      min: 5,
      max: 30,
      step: 0.5,
      default: 15,
    },
    accent: { label: { zh: '喙与足色', en: 'Bill and feet' }, type: 'color', default: '#f06524' },
    skeleton: { label: { zh: '显示 IK 骨骼', en: 'IK skeleton' }, type: 'boolean', default: false },
  },
  presets: [
    {
      name: { zh: '巡航', en: 'Cruise' },
      params: { cadence: 62, repulsion: 1, recovery: 15, accent: '#f06524', skeleton: false },
    },
    {
      name: { zh: '冲刺', en: 'Sprint' },
      params: { cadence: 105, repulsion: 2.2, recovery: 10, accent: '#ed2468', skeleton: false },
    },
    {
      name: { zh: '步态解析', en: 'Gait study' },
      params: { cadence: 32, repulsion: 0, recovery: 24, accent: '#fe6b15', skeleton: true },
    },
  ],
} satisfies Meta
