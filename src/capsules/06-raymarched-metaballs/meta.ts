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
    zh: '用多项式平滑并集连接八个球形距离场，步进求交并以四面体差分估计法线。浅色下三种波长分别追踪出射点和全反射光路，菲涅尔项混合棚拍反光。暗色模拟虹彩金属。无 WebGL2 时以较低分辨率在 CPU 上步进。',
    en: 'Polynomial smooth unions fuse eight sphere fields. Tetrahedral differences estimate the normal. Each wavelength traces its own exit and a possible internal reflection, mixed with studio highlights by Fresnel reflectance. Dark mode models iridescent metal. Without WebGL2, rays march on a smaller CPU grid.',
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
