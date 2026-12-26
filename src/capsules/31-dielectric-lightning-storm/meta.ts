import type { Meta } from '../types'
export default {
  id: 'dielectric-lightning-storm',
  component: 'DielectricLightningStorm',
  order: 31,
  size: '1x1',
  engine: 'Canvas 2D',
  category: 'field',
  title: { zh: '雷暴击穿', en: 'Storm Leader' },
  description: {
    zh: '先导探入雨幕，回击沿导电通道点亮云团与湖面。',
    en: 'Follow branching leaders and a return stroke reflected in the lake.',
  },
  principle: {
    zh: '在云底与接地点间迭代松弛拉普拉斯电势，按电势的 η 次幂随机选取生长边界。击穿后沿父链逆向传递回击，支路随复合衰减。',
    en: 'Laplace relaxation updates the potential around conductive channels. Frontier growth is weighted by potential to the power η. A return wave follows the connected parent path while branches recombine.',
  },
  hint: { zh: '点击设置下一次放电的引雷点。', en: 'Click to place a lightning rod for the next discharge.' },
  controls: {
    eta: {
      type: 'number',
      label: { zh: '击穿指数 η', en: 'Breakdown η' },
      default: 3,
      min: 1,
      max: 6,
      step: 0.1,
    },
    frequency: {
      type: 'number',
      label: { zh: '风暴频率', en: 'Storm rate' },
      default: 1,
      min: 0.35,
      max: 2,
      step: 0.05,
    },
    slant: {
      type: 'number',
      label: { zh: '雨幕倾角', en: 'Rain slant' },
      default: 0.28,
      min: -0.8,
      max: 0.8,
      step: 0.02,
    },
  },
  presets: [
    { name: { zh: '夏雷', en: 'Summer' }, params: { eta: 3, frequency: 1, slant: 0.28 } },
    { name: { zh: '树状', en: 'Branching' }, params: { eta: 1.4, frequency: 1.2, slant: 0.45 } },
    { name: { zh: '直击', en: 'Direct' }, params: { eta: 5.2, frequency: 0.65, slant: -0.2 } },
  ],
  action: { zh: '触发落雷', en: 'Strike' },
} satisfies Meta
