import type { Meta } from '../types'

export default {
  id: 'curl-noise-ocean',
  component: 'CurlNoiseOcean',
  order: 9,
  size: '2x1',
  category: 'field',
  engine: 'Canvas 2D',
  title: { zh: '旋度噪声粒子洋流', en: 'Curl Noise Ocean' },
  description: {
    zh: '数千道丝线勾勒连续洋流。切换指尖涡旋的极性，观察流线绕行和重新汇合。',
    en: 'Thousands of threads reveal a continuous current. Reverse the pointer vortex and watch neighboring streamlines bend around it.',
  },
  principle: {
    zh: '三层二维 Perlin 噪声构成时变流函数。网格中心差分给出双三次插值的节点斜率，旋转其梯度构造无散度速度场。粒子用中点法积分，拖尾通过帧缓冲衰减形成。光学模式下依据比尔–朗伯透射率调色。',
    en: 'Three octaves of 2D Perlin noise drive a moving stream function. Central differences supply the tangents of a bicubic interpolant. Rotating its gradient yields a divergence-free velocity field. Midpoint integration and a fading framebuffer draw streamlines with Beer–Lambert ink colors or emissive light.',
  },
  hint: { zh: '移动指针扰动洋流', en: 'Move to stir the current' },
  controls: {
    turbulence: {
      type: 'number',
      label: { zh: '湍流强度', en: 'Turbulence' },
      min: 0.15,
      max: 1.8,
      step: 0.05,
      default: 1,
    },
    drift: {
      type: 'number',
      label: { zh: '平流速度', en: 'Drift' },
      min: -0.6,
      max: 0.6,
      step: 0.01,
      default: 0.21,
    },
    trail: {
      type: 'number',
      label: { zh: '拖尾时长', en: 'Trail duration (s)' },
      min: 0.12,
      max: 1.2,
      step: 0.02,
      default: 0.54,
    },
    polarity: {
      type: 'select',
      label: { zh: '指针极性', en: 'Pointer field' },
      options: {
        clockwise: { zh: '顺时针', en: 'Clockwise' },
        reverse: { zh: '逆时针', en: 'Counterclockwise' },
        dipole: { zh: '磁偶极子', en: 'Dipole' },
      },
      default: 'clockwise',
    },
    vectorGrid: { type: 'boolean', label: { zh: '流场矢量网格', en: 'Vector grid' }, default: false },
  },
  presets: [
    {
      name: { zh: '蓝潮', en: 'Blue tide' },
      params: { turbulence: 1, drift: 0.21, trail: 0.54, polarity: 'clockwise', vectorGrid: false },
    },
    {
      name: { zh: '逆流', en: 'Undertow' },
      params: { turbulence: 1.5, drift: -0.36, trail: 0.32, polarity: 'reverse', vectorGrid: false },
    },
    {
      name: { zh: '矢量', en: 'Vectors' },
      params: { turbulence: 0.75, drift: 0.14, trail: 0.84, polarity: 'dipole', vectorGrid: true },
    },
  ],
} satisfies Meta
