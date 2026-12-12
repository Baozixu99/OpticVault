import type { Meta } from '../types'
export default {
  id: 'spatial-boids-swarm',
  component: 'SpatialBoidsSwarm',
  order: 12,
  size: '2x1',
  category: 'physics',
  engine: 'Canvas 2D',
  title: { zh: '空间鸟群涌现编队', en: 'Spatial Boids Swarm' },
  description: {
    zh: '1,344 只飞鸟在三维空间中分流、折返和汇合。',
    en: 'A flock of 1,344 birds divides and regroups in three dimensions.',
  },
  hint: {
    zh: '划过鸟群使其分流，移开指针观察汇合',
    en: 'Sweep the flock to divide it, then move away and watch it regroup.',
  },
  principle: {
    zh: '均匀空间哈希只查询相邻 27 格。个体根据邻鸟的间距、平均速度与质心转向。透视导数决定双翼朝向，历史位置绘出短尾迹。',
    en: 'Each bird searches 27 adjacent cells of a 3D spatial hash. Separation, velocity alignment and centroid attraction steer the flock. The derivative of perspective projection orients each wing pair.',
  },
  controls: {
    alignment: {
      label: { zh: '速度对齐', en: 'Alignment' },
      type: 'number',
      default: 1,
      min: 0,
      max: 2,
      step: 0.05,
    },
    cohesion: {
      label: { zh: '群体凝聚', en: 'Cohesion' },
      type: 'number',
      default: 0.94,
      min: 0,
      max: 2,
      step: 0.01,
    },
    separation: {
      label: { zh: '间距排斥', en: 'Separation' },
      type: 'number',
      default: 1.12,
      min: 0.2,
      max: 2.5,
      step: 0.01,
    },
    predator: {
      label: { zh: '捕食半径', en: 'Predator radius' },
      type: 'number',
      default: 0.53,
      min: 0.2,
      max: 0.95,
      step: 0.01,
    },
    speed: {
      label: { zh: '飞行速率', en: 'Flight rate' },
      type: 'number',
      default: 1,
      min: 0.2,
      max: 2,
      step: 0.05,
    },
    trails: { label: { zh: '流线尾迹', en: 'Motion trails' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '洄游', en: 'Migration' },
      params: { alignment: 1, cohesion: 0.94, separation: 1.12, predator: 0.53, speed: 1, trails: true },
    },
    {
      name: { zh: '密集编队', en: 'Formation' },
      params: { alignment: 1.7, cohesion: 1.6, separation: 0.65, predator: 0.74, speed: 1.25, trails: true },
    },
    {
      name: { zh: '散羽', en: 'Plumes' },
      params: { alignment: 0.6, cohesion: 0.43, separation: 1.8, predator: 0.82, speed: 0.65, trails: false },
    },
  ],
} satisfies Meta
