import type { Meta } from '../types'
export default {
  id: 'reaction-diffusion-turing',
  component: 'ReactionDiffusionTuring',
  order: 14,
  size: '1x1',
  category: 'field',
  engine: 'WebGL2',
  title: {
    zh: '反应扩散图灵珊瑚',
    en: 'Turing Coral',
  },
  description: {
    zh: '两种化学物质在釉面下相互转化，斑点会分裂，细枝会自行绕开邻居。',
    en: 'Two reagents beneath the glaze form splitting spots and branching ridges.',
  },
  principle: {
    zh: '双帧缓冲交替求解 Gray–Scott 方程，九点拉普拉斯算子计算扩散，反应项 uv² 将 u 转化为 v。每帧迭代 8 至 12 次，以 v 的浓度梯度计算浮雕法线。',
    en: 'Two framebuffers alternate 8–12 Gray–Scott steps per frame. A nine-point Laplacian models diffusion and the uv² reaction converts u into v. Concentration gradients give the glaze its raised relief.',
  },
  hint: {
    zh: '划过表面播下新种子，调整补给率和消耗率观察分岔。',
    en: 'Paint new seeds, then adjust feed and kill rates to explore branching.',
  },
  controls: {
    feed: {
      label: {
        zh: '补给率 F',
        en: 'Feed F',
      },
      type: 'number',
      default: 0.0545,
      min: 0.01,
      max: 0.085,
      step: 0.0001,
    },
    kill: {
      label: {
        zh: '消耗率 k',
        en: 'Kill k',
      },
      type: 'number',
      default: 0.062,
      min: 0.04,
      max: 0.075,
      step: 0.0001,
    },
    diffusionU: {
      label: {
        zh: '扩散系数 Dᵤ',
        en: 'Diffusion U',
      },
      type: 'number',
      default: 0.98,
      min: 0.7,
      max: 1,
      step: 0.01,
    },
    diffusionV: {
      label: {
        zh: '扩散系数 Dᵥ',
        en: 'Diffusion V',
      },
      type: 'number',
      default: 0.49,
      min: 0.15,
      max: 0.6,
      step: 0.01,
    },
    steps: {
      label: {
        zh: '每帧迭代',
        en: 'Substeps',
      },
      type: 'number',
      default: 10,
      min: 8,
      max: 12,
      step: 1,
    },
    brush: {
      label: {
        zh: '播种半径',
        en: 'Seed radius',
      },
      type: 'number',
      default: 0.045,
      min: 0.025,
      max: 0.14,
      step: 0.005,
    },
    relief: {
      label: {
        zh: '浮雕深度',
        en: 'Relief',
      },
      type: 'number',
      default: 4.1,
      min: 1,
      max: 8,
      step: 0.1,
    },
    seed: {
      label: {
        zh: '初始菌落',
        en: 'Initial colony',
      },
      type: 'select',
      default: 'coral',
      options: {
        coral: {
          zh: '珊瑚枝',
          en: 'Branches',
        },
        mitosis: {
          zh: '细胞',
          en: 'Cells',
        },
        maze: {
          zh: '迷宫',
          en: 'Labyrinth',
        },
      },
    },
  },
  presets: [
    {
      name: {
        zh: '图灵珊瑚',
        en: 'Turing coral',
      },
      params: {
        feed: 0.0545,
        kill: 0.062,
        diffusionU: 0.98,
        diffusionV: 0.49,
        steps: 10,
        brush: 0.045,
        relief: 4.1,
        seed: 'coral',
      },
    },
    {
      name: {
        zh: '有丝分裂细胞',
        en: 'Mitosis',
      },
      params: {
        feed: 0.0367,
        kill: 0.0649,
        diffusionU: 0.98,
        diffusionV: 0.49,
        steps: 12,
        brush: 0.04,
        relief: 5.2,
        seed: 'mitosis',
      },
    },
    {
      name: {
        zh: '脉冲迷宫',
        en: 'Pulse maze',
      },
      params: {
        feed: 0.043,
        kill: 0.06,
        diffusionU: 0.98,
        diffusionV: 0.49,
        steps: 10,
        brush: 0.055,
        relief: 4.6,
        seed: 'maze',
      },
    },
  ],
} satisfies Meta
