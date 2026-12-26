import type { Meta } from '../types'
export default {
  id: 'aerodynamic-autumn-vortex',
  component: 'AerodynamicAutumnVortex',
  order: 32,
  size: '2x1',
  engine: 'Canvas 2D',
  category: 'physics',
  title: { zh: '秋叶尾旋', en: 'Autumn Vortex' },
  description: {
    zh: '金黄银杏与红枫在滑翔和翻滚之间切换，尾流把地毯般的落叶卷回空中。',
    en: 'Ginkgo and maple leaves flutter and tumble into a carpet that a passing vortex lifts again.',
  },
  principle: {
    zh: '采用 Pesavento–Wang 型薄板简化模型，切向与法向相对风速、角速度共同决定环量，压差阻力与力矩耦合俯仰和横滚。地面环形缓冲保留接触姿态。',
    en: 'A reduced Pesavento–Wang plate model couples circulation, normal drag and torque to pitch and roll. A ring buffer retains settled poses for a moving helical wake.',
  },
  hint: { zh: '沿地面快速划动卷起落叶。', en: 'Sweep the ground quickly to launch a vortex.' },
  controls: {
    wind: {
      type: 'number',
      label: { zh: '林间风', en: 'Breeze' },
      default: 0.28,
      min: -1,
      max: 1,
      step: 0.04,
    },
    inertia: {
      type: 'number',
      label: { zh: '转动惯量', en: 'Inertia' },
      default: 1,
      min: 0.4,
      max: 2,
      step: 0.05,
    },
    lift: {
      type: 'number',
      label: { zh: '尾流强度', en: 'Wake strength' },
      default: 1,
      min: 0.4,
      max: 2,
      step: 0.1,
    },
  },
  presets: [
    { name: { zh: '金秋', en: 'Amber' }, params: { wind: 0.28, inertia: 1, lift: 1 } },
    { name: { zh: '翻滚', en: 'Tumbling' }, params: { wind: 0.6, inertia: 1.8, lift: 1.5 } },
    { name: { zh: '轻盈', en: 'Flutter' }, params: { wind: -0.12, inertia: 0.55, lift: 0.8 } },
  ],
} satisfies Meta
