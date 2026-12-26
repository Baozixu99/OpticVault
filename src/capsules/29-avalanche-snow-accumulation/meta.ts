import type { Meta } from '../types'
export default {
  id: 'avalanche-snow-accumulation',
  component: 'AvalancheSnowAccumulation',
  order: 29,
  size: '2x2',
  engine: 'Canvas 2D',
  category: 'field',
  title: { zh: '雪檐与微雪崩', en: 'Snowdrift Lab' },
  description: {
    zh: '卷雪落在三层冰架上，堆高、崩落并再次堆积。',
    en: 'Turbulent snow settles on three shelves, then cascades into lower drifts.',
  },
  principle: {
    zh: '以横向等距雪柱积分降雪体积。相邻高度差超过休止角时向低处转移，檐边超载时雪团离开高度场，重新参与碰撞。融化的体积单独计量。',
    en: 'A curl field advects flakes. Each impact adds volume to a height field. Excess slope transfers mass downhill and overloaded edges shed parcels that can land again. Meltwater is tracked separately.',
  },
  hint: {
    zh: '快扫雪檐卷起积雪。开启暖阳后移动光束，双击实验舱画布清空雪层。',
    en: 'Flick a shelf. Steer the solar beam when enabled. Double-click the lab canvas to clear the drifts.',
  },
  controls: {
    snowfall: {
      type: 'number',
      label: { zh: '降雪强度', en: 'Snowfall' },
      default: 1,
      min: 0.2,
      max: 3,
      step: 0.1,
    },
    repose: {
      type: 'number',
      label: { zh: '休止角 °', en: 'Repose °' },
      default: 38,
      min: 18,
      max: 55,
      step: 1,
    },
    wind: {
      type: 'number',
      label: { zh: '山谷风', en: 'Valley wind' },
      default: 0.2,
      min: -1,
      max: 1,
      step: 0.05,
    },
    solar: { type: 'boolean', label: { zh: '暖阳融雪', en: 'Solar melt beam' }, default: false },
  },
  presets: [
    { name: { zh: '初雪', en: 'First snow' }, params: { snowfall: 1, repose: 38, wind: 0.2, solar: false } },
    {
      name: { zh: '风暴', en: 'Whiteout' },
      params: { snowfall: 2.8, repose: 26, wind: -0.65, solar: false },
    },
    { name: { zh: '消融', en: 'Thaw' }, params: { snowfall: 0.5, repose: 45, wind: 0.1, solar: true } },
  ],
  action: { zh: '暴风雪脉冲', en: 'Blizzard pulse' },
} satisfies Meta
