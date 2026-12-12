import type { Meta } from '../types'

export default {
  id: 'soc-thermal-diffusion',
  component: 'SocThermalDiffusion',
  order: 27,
  size: '1x1',
  category: 'field',
  engine: 'WebGL2',
  title: { zh: '异构 SoC 热扩散与 DVFS', en: 'SoC Heat & DVFS' },
  description: {
    zh: '观察异构晶圆上的热点沿金属布线扩散，过热时触发降频波纹。',
    en: 'Follow hot spots across a heterogeneous die as the clock slows to protect the silicon.',
  },
  principle: {
    zh: '双帧缓冲交替求解 ∂T/∂t = ∇·(α∇T) + Q − γ(T − 25°C)。各模块沿横纵方向导热不同，交界面取调和平均。最高结温达到阈值时，DVFS 同步降低电压和频率，动态功耗按 V²f 缩减。降温 12°C 后恢复。',
    en: 'Two FBOs alternate steps of ∂T/∂t = ∇·(α∇T) + Q − γ(T − 25°C). Each block conducts differently along x and y. Face fluxes use harmonic means. At the peak junction limit, DVFS reduces voltage and frequency, cutting dynamic power as V²f. The clock recovers 12°C below the limit.',
  },
  hint: {
    zh: '划过核心增加负载，按住直至触发降频。',
    en: 'Sweep over a core to add load. Hold to trigger DVFS.',
  },
  controls: {
    diffusivity: {
      type: 'number',
      label: { zh: '热扩散率倍率', en: 'Diffusivity ×' },
      default: 1,
      min: 0.25,
      max: 1.5,
      step: 0.05,
    },
    cooling: {
      type: 'number',
      label: { zh: '散热系数 γ', en: 'Cooling γ' },
      default: 1,
      min: 0.4,
      max: 1.8,
      step: 0.05,
    },
    load: {
      type: 'number',
      label: { zh: '芯片负载倍率', en: 'Chip load ×' },
      default: 1,
      min: 0.25,
      max: 1.8,
      step: 0.05,
    },
    threshold: {
      type: 'number',
      label: { zh: '降频阈值 °C', en: 'DVFS limit °C' },
      default: 90,
      min: 70,
      max: 105,
      step: 1,
    },
    workload: {
      type: 'select',
      label: { zh: '负载分配', en: 'Workload' },
      default: 'mixed',
      options: {
        mixed: { zh: '混合负载', en: 'Mixed' },
        compute: { zh: '神经网络推理', en: 'NPU inference' },
        graphics: { zh: '图形渲染', en: 'GPU rendering' },
      },
    },
    isotherms: { type: 'boolean', label: { zh: '等温线', en: 'Isotherms' }, default: true },
  },
  presets: [
    {
      name: { zh: '均衡负载', en: 'Balanced' },
      params: { diffusivity: 1, cooling: 1, load: 1, threshold: 90, workload: 'mixed', isotherms: true },
    },
    {
      name: { zh: '推理压测', en: 'NPU stress' },
      params: {
        diffusivity: 0.65,
        cooling: 0.85,
        load: 1.4,
        threshold: 86,
        workload: 'compute',
        isotherms: true,
      },
    },
    {
      name: { zh: '光追渲染', en: 'Ray tracing' },
      params: {
        diffusivity: 1.35,
        cooling: 1.15,
        load: 1.25,
        threshold: 95,
        workload: 'graphics',
        isotherms: true,
      },
    },
  ],
} satisfies Meta
