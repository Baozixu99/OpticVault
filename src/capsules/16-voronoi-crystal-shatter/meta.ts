import type { Meta } from '../types'
export default {
  id: 'voronoi-crystal-shatter',
  component: 'VoronoiCrystalShatter',
  order: 16,
  size: '1x1',
  category: 'physics',
  engine: 'Canvas 2D',
  title: { zh: '泰森晶体碎裂与时光倒流', en: 'Voronoi Crystal Shatter' },
  description: {
    zh: '冲击让镜面晶体化为棱角分明的碎片，放慢时间观察拼合。',
    en: 'Break a brilliant-cut crystal into mirrored shards. Slow time to follow their return.',
  },
  hint: {
    zh: '点击任意位置引爆，观察碎片回旋愈合',
    en: 'Click anywhere to fracture the gem and watch it reassemble.',
  },
  principle: {
    zh: '在冲击点附近加密采样，沿各对种子的垂直平分线裁切宝石。用面积积分求出每块碎片的质心，独立解算平动与转动。悬停后，带立方项的阻尼弹簧将碎片拉回原位。',
    en: 'Bisecting planes clip the gemstone into cells with finer grains near impact. Area centroids anchor translation and spin. After the burst, a damped cubic spring restores each pose.',
  },
  controls: {
    pieces: {
      label: { zh: '碎片数量', en: 'Shard count' },
      type: 'number',
      default: 62,
      min: 24,
      max: 112,
      step: 1,
    },
    energy: {
      label: { zh: '冲击能量', en: 'Impact energy' },
      type: 'number',
      default: 1,
      min: 0.35,
      max: 1.75,
      step: 0.05,
    },
    returnForce: {
      label: { zh: '复原刚度', en: 'Return stiffness' },
      type: 'number',
      default: 1,
      min: 0.5,
      max: 2,
      step: 0.05,
    },
    hue: {
      label: { zh: '宝石色相', en: 'Crystal hue' },
      type: 'number',
      default: 224,
      min: 0,
      max: 360,
      step: 1,
    },
    cycle: {
      label: { zh: '脉冲间隔', en: 'Pulse interval' },
      type: 'number',
      default: 4.8,
      min: 3.2,
      max: 9,
      step: 0.1,
    },
    automatic: { label: { zh: '周期冲击', en: 'Auto impact' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '蓝宝石', en: 'Sapphire' },
      params: { pieces: 62, energy: 1, returnForce: 1, hue: 224, cycle: 4.8, automatic: true },
    },
    {
      name: { zh: '碧玺', en: 'Tourmaline' },
      params: { pieces: 96, energy: 1.35, returnForce: 1.8, hue: 162, cycle: 4.2, automatic: true },
    },
    {
      name: { zh: '紫水晶', en: 'Amethyst' },
      params: { pieces: 42, energy: 0.77, returnForce: 0.55, hue: 284, cycle: 6.2, automatic: true },
    },
  ],
} satisfies Meta
