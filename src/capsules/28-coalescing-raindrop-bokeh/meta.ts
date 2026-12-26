import type { Meta } from '../types'
export default {
  id: 'coalescing-raindrop-bokeh',
  component: 'CoalescingRaindropBokeh',
  order: 28,
  size: '2x1',
  engine: 'WebGL2',
  category: 'optics',
  title: { zh: '凝露与散景', en: 'Rain on Glass' },
  description: {
    zh: '越过钉扎阈值的水珠沿玻璃蜿蜒，放大倒映窗外的灯影。',
    en: 'Condensation beads break free, merge and invert the moving lights beyond the glass.',
  },
  principle: {
    zh: '以半径立方记录体积。重力超过接触线滞后力后开始滑动，回滞使运动持续。球冠法线用于斯涅尔折射与菲涅尔边缘反射，轨迹随再凝结变淡。',
    en: 'Volume scales with radius cubed. Contact-line hysteresis separates release from arrest. Snell refraction through spherical caps inverts the scene. Condensation closes each clear trail.',
  },
  hint: {
    zh: '划过玻璃擦雾推落水珠，左右移动改变横风。',
    en: 'Wipe the mist and push drops together. Move sideways to steer the wind.',
  },
  controls: {
    condensation: {
      type: 'number',
      label: { zh: '凝露速率', en: 'Condensation' },
      default: 1,
      min: 0.2,
      max: 3,
      step: 0.1,
    },
    wind: { type: 'number', label: { zh: '横风', en: 'Crosswind' }, default: 0, min: -1, max: 1, step: 0.05 },
    pinning: {
      type: 'number',
      label: { zh: '钉扎半径', en: 'Pinning radius' },
      default: 5,
      min: 3,
      max: 8,
      step: 0.1,
    },
  },
  presets: [
    { name: { zh: '细雨', en: 'Drizzle' }, params: { condensation: 1, wind: 0, pinning: 5 } },
    { name: { zh: '倾盆', en: 'Downpour' }, params: { condensation: 2.6, wind: 0.4, pinning: 3.8 } },
    { name: { zh: '静窗', en: 'Still pane' }, params: { condensation: 0.45, wind: -0.15, pinning: 7 } },
  ],
} satisfies Meta
