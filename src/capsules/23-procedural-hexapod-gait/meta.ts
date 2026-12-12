import type { Meta } from '../types'
export default {
  id: 'procedural-hexapod-gait',
  component: 'ProceduralHexapodGait',
  order: 23,
  size: '2x1',
  category: 'physics',
  engine: 'Canvas 2D',
  title: { zh: '六足机器人地形自适应步态', en: 'Adaptive Hexapod Gait' },
  description: {
    zh: '引导机器人穿过起伏地形，观察三角步态交替与支撑足锁定。',
    en: 'Guide a six-legged walker over rolling terrain and inspect its planted tripod contacts.',
  },
  hint: {
    zh: '移动指针引导转向，开启步态读数后用 0.2 倍速查看落足',
    en: 'Steer with the pointer. Enable gait labels and slow to 0.2× to inspect footfalls.',
  },
  principle: {
    zh: '在世界坐标采样二维 Simplex 高程。两组三足相差半个周期。支撑足锁定落点，摆动沿抛物线迈向预测点。最小二乘拟合支撑平面，阻尼稳定躯干。基节偏航与余弦定理解算股节和胫节，力矩指示采用单位垂直载荷下的力臂估计。',
    en: '2D simplex noise sets world elevations. Two tripods run half a period apart. Stance anchors remain fixed and parabolic swings seek predicted footholds. Least-squares contact slopes stabilize body tilt. Coxa yaw and the cosine rule solve each femur and tibia. Torque indicators estimate leverage under unit vertical load.',
  },
  controls: {
    cadence: {
      type: 'number',
      min: 0.35,
      max: 2.1,
      step: 0.05,
      default: 1.15,
      label: { zh: '步频 (Hz)', en: 'Stride rate (Hz)' },
    },
    lift: {
      type: 'number',
      min: 7,
      max: 34,
      step: 1,
      default: 23,
      label: { zh: '抬足高度', en: 'Foot lift' },
    },
    duty: {
      type: 'number',
      min: 0.5,
      max: 0.78,
      step: 0.01,
      default: 0.62,
      label: { zh: '支撑占空比', en: 'Stance duty' },
    },
    stride: { type: 'number', min: 18, max: 56, step: 1, default: 44, label: { zh: '步幅', en: 'Stride' } },
    terrain: {
      type: 'number',
      min: 0,
      max: 28,
      step: 1,
      default: 19,
      label: { zh: '地形起伏', en: 'Terrain relief' },
    },
    diagnostics: {
      type: 'boolean',
      default: false,
      label: { zh: '相位与关节力矩', en: 'Phase and joint torque' },
    },
  },
  presets: [
    { name: { zh: '山脊穿行', en: 'Ridgeline' }, params: {} },
    {
      name: { zh: '三角步态', en: 'Tripod' },
      params: { duty: 0.5, cadence: 0.7, diagnostics: true, terrain: 13 },
    },
    { name: { zh: '高抬腿', en: 'High step' }, params: { lift: 33, terrain: 27, duty: 0.69, cadence: 1.3 } },
  ],
} satisfies Meta
