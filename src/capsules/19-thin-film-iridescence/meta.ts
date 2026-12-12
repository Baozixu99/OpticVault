import type { Meta } from '../types'
export default {
  id: 'thin-film-iridescence',
  component: 'ThinFilmIridescence',
  order: 19,
  size: '1x1',
  category: 'optics',
  engine: 'WebGL2',
  title: {
    zh: '薄膜干涉全息光学镀膜',
    en: 'Thin-Film Iridescence',
  },
  description: {
    zh: '倾转镀膜样片，虹彩在三棱镜阵列与同心拉丝之间流动。',
    en: 'Tilt the coated sample to sweep iridescence across microprisms and concentric brush marks.',
  },
  principle: {
    zh: '按斯涅尔定律求膜内折射角，利用光程差 2nd cos θ 在 650、535、455 nm 三个波长叠加多束干涉。对 s、p 两个偏振的反射率求平均，再按拉丝切线计算各向异性高光。',
    en: 'Snell refraction sets the optical path difference 2nd cos θ. Airy reflectance sums repeated reflections at 650, 535 and 455 nm for both polarizations. The local brush tangent shapes the anisotropic highlights.',
  },
  hint: {
    zh: '移动指针倾转样片，调节膜厚和微棱镜周期比较颜色。',
    en: 'Move to tilt the sample. Vary film thickness and prism pitch to compare the spectra.',
  },
  controls: {
    thickness: {
      label: {
        zh: '膜厚 / nm',
        en: 'Thickness / nm',
      },
      type: 'number',
      default: 452,
      min: 150,
      max: 800,
      step: 1,
    },
    ior: {
      label: {
        zh: '薄膜折射率',
        en: 'Film index',
      },
      type: 'number',
      default: 1.52,
      min: 1.05,
      max: 2.3,
      step: 0.01,
    },
    pitch: {
      label: {
        zh: '棱镜周期 / μm',
        en: 'Prism pitch / μm',
      },
      type: 'number',
      default: 145,
      min: 45,
      max: 325,
      step: 5,
    },
    slope: {
      label: {
        zh: '晶面坡度',
        en: 'Facet slope',
      },
      type: 'number',
      default: 0.47,
      min: 0.03,
      max: 0.87,
      step: 0.01,
    },
    brushing: {
      label: {
        zh: '拉丝强度',
        en: 'Brush strength',
      },
      type: 'number',
      default: 0.82,
      min: 0,
      max: 1,
      step: 0.01,
    },
    rotation: {
      label: {
        zh: '自动倾转',
        en: 'Auto tilt',
      },
      type: 'number',
      default: 0.78,
      min: 0,
      max: 2,
      step: 0.01,
    },
    engraving: {
      label: {
        zh: '刻度徽章',
        en: 'Engraved dial',
      },
      type: 'boolean',
      default: true,
    },
  },
  presets: [
    {
      name: {
        zh: '鸢尾虹膜',
        en: 'Iris',
      },
      params: {
        thickness: 452,
        ior: 1.52,
        pitch: 145,
        slope: 0.47,
        brushing: 0.82,
        rotation: 0.78,
        engraving: true,
      },
    },
    {
      name: {
        zh: '孔雀釉',
        en: 'Peacock glaze',
      },
      params: {
        thickness: 568,
        ior: 1.68,
        pitch: 230,
        slope: 0.26,
        brushing: 0.53,
        rotation: 0.58,
        engraving: false,
      },
    },
    {
      name: {
        zh: '极光钢印',
        en: 'Aurora foil',
      },
      params: {
        thickness: 735,
        ior: 1.42,
        pitch: 85,
        slope: 0.65,
        brushing: 1,
        rotation: 1.17,
        engraving: true,
      },
    },
  ],
} satisfies Meta
