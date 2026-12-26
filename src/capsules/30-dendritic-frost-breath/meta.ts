import type { Meta } from '../types'
export default {
  id: 'dendritic-frost-breath',
  component: 'DendriticFrostBreath',
  order: 30,
  size: '1x1',
  engine: 'WebGL2',
  category: 'optics',
  title: { zh: '呵气冰窗', en: 'Frost Ferns' },
  description: {
    zh: '温热的指尖划开一扇冰窗，羽状晶枝沿水膜重新生长。',
    en: 'Trace a warm path through ice and watch dendrites reclaim it.',
  },
  principle: {
    zh: '交替写入两张纹理，扩散水汽与热量。六重各向异性调节冰水界面速度，凝固放热，局部升温将固相转为折射水膜。',
    en: 'Two textures alternate vapor and heat diffusion. Sixfold anisotropy sets interface speed. Freezing releases heat and a warm touch converts ice into a refractive film.',
  },
  hint: {
    zh: '划动或按住融霜，移开后观察再结晶。',
    en: 'Draw or hold to melt ice. Lift to let the film refreeze.',
  },
  controls: {
    cold: {
      type: 'number',
      label: { zh: '过冷度', en: 'Supercooling' },
      default: 1,
      min: 0.3,
      max: 2,
      step: 0.1,
    },
    humidity: {
      type: 'number',
      label: { zh: '湿度', en: 'Humidity' },
      default: 0.8,
      min: 0.2,
      max: 1,
      step: 0.05,
    },
    breath: {
      type: 'number',
      label: { zh: '热源半径', en: 'Breath radius' },
      default: 0.16,
      min: 0.06,
      max: 0.32,
      step: 0.01,
    },
  },
  presets: [
    { name: { zh: '冰羽', en: 'Feathers' }, params: { cold: 1, humidity: 0.8, breath: 0.16 } },
    { name: { zh: '严寒', en: 'Deep freeze' }, params: { cold: 1.9, humidity: 1, breath: 0.13 } },
    { name: { zh: '回暖', en: 'Mild air' }, params: { cold: 0.45, humidity: 0.45, breath: 0.23 } },
  ],
} satisfies Meta
