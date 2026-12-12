import type { Meta } from '../types'
export default {
  id: 'water-ripples-caustics',
  component: 'WaterRipplesCaustics',
  order: 13,
  size: '1x1',
  category: 'field',
  engine: 'WebGL2',
  title: {
    zh: '交互水波与折射焦散',
    en: 'Water Ripples & Caustics',
  },
  description: {
    zh: '水波拧弯池底刻线，交叠的细浪将阳光聚成流动的光网。',
    en: 'Ripples bend the engraved grid and focus sunlight into shifting threads.',
  },
  principle: {
    zh: '双帧缓冲交替更新波高和竖直速度。由高度梯度恢复法线，按斯涅尔定律追迹视线与阳光，折射光束足迹的雅可比行列式决定焦散亮度。',
    en: 'Two framebuffers alternate height and vertical velocity. The gradient gives surface normals for Snell refraction. The Jacobian determinant of the solar ray footprint controls caustic intensity.',
  },
  hint: {
    zh: '划过水面拉出尾波，轻点激起涟漪。',
    en: 'Sweep across the water to leave a wake, or tap for a ripple.',
  },
  controls: {
    speed: {
      label: {
        zh: '波速',
        en: 'Wave speed',
      },
      type: 'number',
      default: 0.52,
      min: 0.22,
      max: 0.66,
      step: 0.01,
    },
    loss: {
      label: {
        zh: '阻尼',
        en: 'Damping',
      },
      type: 'number',
      default: 0.007,
      min: 0.002,
      max: 0.035,
      step: 0.001,
    },
    amplitude: {
      label: {
        zh: '扰动强度',
        en: 'Impulse',
      },
      type: 'number',
      default: 0.94,
      min: 0.25,
      max: 1.65,
      step: 0.01,
    },
    depth: {
      label: {
        zh: '水深',
        en: 'Depth',
      },
      type: 'number',
      default: 0.33,
      min: 0.1,
      max: 0.72,
      step: 0.01,
    },
    ior: {
      label: {
        zh: '折射率',
        en: 'Refractive index',
      },
      type: 'number',
      default: 1.333,
      min: 1.05,
      max: 1.68,
      step: 0.001,
    },
    rainfall: {
      label: {
        zh: '雨滴 / 秒',
        en: 'Drops per second',
      },
      type: 'number',
      default: 3.5,
      min: 0,
      max: 9,
      step: 0.25,
    },
    showGrid: {
      label: {
        zh: '池底刻线',
        en: 'Pool grid',
      },
      type: 'boolean',
      default: true,
    },
  },
  presets: [
    {
      name: {
        zh: '正午浅池',
        en: 'Noon pool',
      },
      params: {
        speed: 0.52,
        loss: 0.007,
        amplitude: 0.94,
        depth: 0.33,
        ior: 1.333,
        rainfall: 3.5,
        showGrid: true,
      },
    },
    {
      name: {
        zh: '骤雨',
        en: 'Cloudburst',
      },
      params: {
        speed: 0.62,
        loss: 0.009,
        amplitude: 1.23,
        depth: 0.41,
        ior: 1.36,
        rainfall: 7.25,
        showGrid: true,
      },
    },
    {
      name: {
        zh: '静谧深泉',
        en: 'Still spring',
      },
      params: {
        speed: 0.37,
        loss: 0.005,
        amplitude: 0.82,
        depth: 0.55,
        ior: 1.41,
        rainfall: 0.75,
        showGrid: false,
      },
    },
  ],
} satisfies Meta
