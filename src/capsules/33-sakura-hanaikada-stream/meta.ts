import type { Meta } from '../types'
export default {
  id: 'sakura-hanaikada-stream',
  component: 'SakuraHanaikadaStream',
  order: 33,
  size: '2x1',
  engine: 'Canvas 2D',
  category: 'transition',
  title: { zh: '樱吹雪与花筏', en: 'Petal Rafts' },
  description: {
    zh: '花瓣翻飞入水，涟漪随流展开，漂浮的花瓣在石后汇成花筏。',
    en: 'Blossoms land on a stream and gather in the wakes of smooth stones.',
  },
  principle: {
    zh: '触水瞬间从空中运动切换为平流。圆柱势流与交替脱落的尾涡叠加，近邻弯月面引力与短程排斥形成可拆散的花筏。',
    en: 'At contact, ballistic petals switch to surface advection. Cylinder potential flow and alternating eddies compete with capillary attraction and short-range repulsion.',
  },
  hint: {
    zh: '上方挥动送风，划过水面用双涡拆散花筏。',
    en: 'Brush the air for a gust or stir the water to separate rafts.',
  },
  controls: {
    current: {
      type: 'number',
      label: { zh: '流速', en: 'Current' },
      default: 1,
      min: 0.25,
      max: 2,
      step: 0.05,
    },
    bond: {
      type: 'number',
      label: { zh: '毛细吸引', en: 'Capillarity' },
      default: 1,
      min: 0,
      max: 2,
      step: 0.1,
    },
    breeze: {
      type: 'number',
      label: { zh: '春风', en: 'Spring breeze' },
      default: 0.35,
      min: -1,
      max: 1,
      step: 0.05,
    },
  },
  presets: [
    { name: { zh: '花筏', en: 'Rafts' }, params: { current: 1, bond: 1, breeze: 0.35 } },
    { name: { zh: '急流', en: 'Rapids' }, params: { current: 1.8, bond: 0.3, breeze: -0.5 } },
    { name: { zh: '静湾', en: 'Still pool' }, params: { current: 0.45, bond: 1.9, breeze: 0.1 } },
  ],
} satisfies Meta
