import type { Meta } from '../types'

export default {
  id: 'raymarched-metaballs',
  component: 'RaymarchedMetaballs',
  order: 5,
  size: '1x1',
  category: 'optics',
  engine: 'WebGL2',
  title: { zh: 'SDF 液态晶体', en: 'Liquid Crystal' },
  description: {
    zh: '用一颗可控液滴拉伸晶体，观察折射的软箱光带如何穿过液桥。',
    en: 'Draw out a liquid bridge and watch refracted studio lights bend across its surface.',
  },
  principle: {
    zh: '多项式平滑最小值将球体距离场连续地拼合。片段着色器沿视线步进，再由四面体有限差分估计法线。折射光在晶体内部二次步进，红绿蓝三种折射率产生色散，菲涅尔项控制反射。暗色模式模拟虹彩金属。',
    en: 'A polynomial smooth minimum fuses sphere distance fields. Rays march to the surface where tetrahedral differences recover its normal. A second march finds the exit along the transmitted path. Three refractive indices split the spectrum and Fresnel controls the reflection. Dark mode models iridescent metal.',
  },
  hint: { zh: '移动指针牵引主液滴', en: 'Move to steer the lead droplet' },
  controls: {
    fusion: {
      type: 'number',
      label: { zh: '液桥宽度', en: 'Fusion width' },
      min: 0.04,
      max: 0.65,
      step: 0.01,
      default: 0.3,
    },
    excursion: {
      type: 'number',
      label: { zh: '运动幅度', en: 'Excursion' },
      min: 0.4,
      max: 1.4,
      step: 0.02,
      default: 1,
    },
    ior: {
      type: 'number',
      label: { zh: '折射率', en: 'Refractive index' },
      min: 1.08,
      max: 1.8,
      step: 0.01,
      default: 1.38,
    },
    dispersion: {
      type: 'number',
      label: { zh: '色散', en: 'Dispersion' },
      min: 0,
      max: 0.07,
      step: 0.001,
      default: 0.019,
    },
    tint: { type: 'color', label: { zh: '晶体色调', en: 'Crystal tint' }, default: '#3978ff' },
  },
  presets: [
    {
      name: { zh: '冰晶', en: 'Ice' },
      params: { fusion: 0.3, excursion: 1, ior: 1.38, dispersion: 0.019, tint: '#3978ff' },
    },
    {
      name: { zh: '紫水晶', en: 'Amethyst' },
      params: { fusion: 0.44, excursion: 0.68, ior: 1.59, dispersion: 0.036, tint: '#8947ff' },
    },
    {
      name: { zh: '海露', en: 'Sea dew' },
      params: { fusion: 0.13, excursion: 1.22, ior: 1.27, dispersion: 0.012, tint: '#00b8b3' },
    },
  ],
} satisfies Meta
