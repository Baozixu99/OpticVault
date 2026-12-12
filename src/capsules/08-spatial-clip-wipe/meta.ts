import type { Meta } from '../types'

export default {
  id: 'spatial-clip-wipe',
  component: 'SpatialClipWipe',
  order: 7,
  size: '2x1',
  category: 'transition',
  engine: 'Canvas 2D',
  title: { zh: '跨界双世界转场', en: 'Spatial Clip Wipe' },
  description: {
    zh: '拖动斜切光幕，让同一台波动机械装置从工程蓝图过渡到星体粒子流。',
    en: 'Drag a diagonal light curtain across a wave machine to turn CAD linework into luminous orbits.',
  },
  principle: {
    zh: '振动轴承跟随两列反向行波。两侧共用轴心和曲柄坐标。左侧实时测量销轴水平间距、轴承半径和曲柄角，右侧按过去 1.55 秒的轨迹重建粒子尾迹。',
    en: 'Two counter-propagating modes drive five bearings. Both Canvas clips share one set of axle and crank coordinates. Live dimensions measure horizontal pin spacing, hub radius and crank angle. A 1.55-second analytic history drives the luminous trails.',
  },
  hint: { zh: '按住拖动光幕，松开恢复扫掠', en: 'Drag the curtain. Release to resume the sweep.' },
  controls: {
    amplitude: {
      label: { zh: '波浪振幅', en: 'Wave amplitude' },
      type: 'number',
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.76,
    },
    frequency: {
      label: { zh: '机械频率', en: 'Drive rate' },
      type: 'number',
      min: 0.1,
      max: 2.5,
      step: 0.05,
      default: 1,
    },
    sweep: {
      label: { zh: '扫掠角速度', en: 'Sweep rate' },
      type: 'number',
      min: 0,
      max: 2,
      step: 0.01,
      default: 0.64,
    },
    tilt: {
      label: { zh: '光幕倾斜度', en: 'Curtain slope' },
      type: 'number',
      min: 0,
      max: 0.75,
      step: 0.01,
      default: 0.31,
    },
    dimensionLines: {
      label: { zh: '尺寸与角度标注', en: 'Dimensions and angles' },
      type: 'boolean',
      default: true,
    },
  },
  presets: [
    {
      name: { zh: '巡回扫掠', en: 'Sweep' },
      params: { amplitude: 0.76, frequency: 1, sweep: 0.64, tilt: 0.31, dimensionLines: true },
    },
    {
      name: { zh: '共振', en: 'Resonance' },
      params: { amplitude: 1, frequency: 1.86, sweep: 0.28, tilt: 0.48, dimensionLines: false },
    },
    {
      name: { zh: '精密测量', en: 'Calipers' },
      params: { amplitude: 0.45, frequency: 0.45, sweep: 0, tilt: 0.1, dimensionLines: true },
    },
  ],
} satisfies Meta
