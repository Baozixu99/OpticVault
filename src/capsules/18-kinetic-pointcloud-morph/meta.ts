import type { Meta } from '../types'
export default {
  id: 'kinetic-pointcloud-morph',
  component: 'KineticPointcloudMorph',
  order: 18,
  size: '2x1',
  category: 'transition',
  engine: 'Canvas 2D',
  title: { zh: '粒子点云排版形变场', en: 'Kinetic Point Cloud Morph' },
  description: {
    zh: '5,600 颗微粒在涡旋中拆解字形，随弹簧力收拢成下一组文字。',
    en: 'Watch 5,600 particles spiral out of one word and spring into the next.',
  },
  hint: {
    zh: '移过文字推开粒子。可输入含 1 至 12 条文字的 JSON 数组，每条最多 24 个字符。',
    en: 'Sweep through the words. Supply a JSON array of 1–12 strings, up to 24 characters each.',
  },
  principle: {
    zh: '离屏画布栅格化字形，按笔画覆盖面积布置扰动六角采样网格。旋转两层噪声的解析梯度形成无散度涡流脉冲，阻尼弹簧将每颗粒子收束到新字形的目标点。',
    en: 'An offscreen canvas rasterizes glyphs for a jittered hexagonal sampler. Rotating the analytic gradients of two noise layers yields a divergence-free impulse. Damped springs bring particles back to their new targets.',
  },
  controls: {
    interval: {
      label: { zh: '轮换间隔', en: 'Word interval' },
      type: 'number',
      default: 3.6,
      min: 1.6,
      max: 8,
      step: 0.1,
    },
    swirl: {
      label: { zh: '涡旋强度', en: 'Vortex impulse' },
      type: 'number',
      default: 1,
      min: 0.1,
      max: 1.8,
      step: 0.05,
    },
    spring: {
      label: { zh: '弹簧刚度', en: 'Spring stiffness' },
      type: 'number',
      default: 1,
      min: 0.45,
      max: 2,
      step: 0.05,
    },
    radius: {
      label: { zh: '排斥半径', en: 'Repulsion radius' },
      type: 'number',
      default: 0.094,
      min: 0.04,
      max: 0.21,
      step: 0.002,
    },
    size: {
      label: { zh: '粒子尺寸', en: 'Particle size' },
      type: 'number',
      default: 1,
      min: 0.6,
      max: 1.6,
      step: 0.05,
    },
    hue: {
      label: { zh: '起始色相', en: 'Initial hue' },
      type: 'number',
      default: 184,
      min: 0,
      max: 360,
      step: 1,
    },
    cycle: { label: { zh: '自动轮换', en: 'Auto cycle' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '棱彩', en: 'Prismatic' },
      params: { interval: 3.6, swirl: 1, spring: 1, radius: 0.094, size: 1, hue: 184, cycle: true },
    },
    {
      name: { zh: '琥珀涡旋', en: 'Amber swirls' },
      params: { interval: 4.5, swirl: 1.3, spring: 0.6, radius: 0.15, size: 1.08, hue: 290, cycle: true },
    },
    {
      name: { zh: '急速排版', en: 'Quick type' },
      params: { interval: 2.2, swirl: 0.8, spring: 1.75, radius: 0.062, size: 0.85, hue: 132, cycle: true },
    },
  ],
  data: ['OPTIC', 'PHYSICS', 'EMBODIED', '60 FPS'],
  dataType: 'string[]',
  action: { zh: '切换至下一词', en: 'Next word' },
  validate: (input) =>
    Array.isArray(input) &&
    input.length >= 1 &&
    input.length <= 12 &&
    input.every(
      (text) =>
        typeof text === 'string' &&
        text.trim().length > 0 &&
        Array.from(text).length <= 24 &&
        !/[\r\n]/.test(text),
    ),
} satisfies Meta
