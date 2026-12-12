import type { Meta } from '../types'

export default {
  id: 'mixed-criticality-scheduler',
  component: 'MixedCriticalityScheduler',
  order: 25,
  size: '2x1',
  category: 'spatial',
  engine: 'Canvas 2D',
  title: { zh: '混合关键级实时流量调度', en: 'Mixed-Criticality Scheduler' },
  description: {
    zh: '向低关键级队列注入洪峰，观察加权仲裁器如何保护周期控制流的响应时间。',
    en: 'Flood burst queues and watch adaptive arbitration protect periodic control traffic.',
  },
  principle: {
    zh: '每微秒服务一个包。细粒度加权轮转按队列水位累积服务额度，拥塞时提高 HC 权重。每周期最多三个控制包，等待四微秒后优先清空，故模型内最坏响应不超过七微秒。对数示波器记录 HC 批次峰值和 LC 平均延迟，红线为八微秒截止期。',
    en: 'One packet is served per microsecond. Smooth weighted round robin accrues credit by queue depth and raises HC weight under congestion. Each period releases at most three HC packets. Priority after four microseconds bounds response at seven. The log scope plots HC batch peaks and mean LC latency against an 8 µs deadline.',
  },
  hint: {
    zh: '划过或点击左侧 LC 队列注入突发流量',
    en: 'Sweep or tap an LC queue on the left to inject a surge.',
  },
  controls: {
    period: {
      type: 'number',
      min: 8,
      max: 20,
      step: 1,
      default: 12,
      label: { zh: '控制周期 (µs)', en: 'HC period (µs)' },
    },
    burstLoad: {
      type: 'number',
      min: 10,
      max: 100,
      step: 5,
      default: 55,
      label: { zh: '突发负载 (%)', en: 'Burst load (%)' },
    },
    reserve: {
      type: 'number',
      min: 3,
      max: 8,
      step: 1,
      default: 5,
      label: { zh: '实时基础权重', en: 'Base HC weight' },
    },
  },
  presets: [
    { name: { zh: '混合流量', en: 'Mixed' }, params: {} },
    { name: { zh: '满载', en: 'Saturation' }, params: { burstLoad: 100, period: 8, reserve: 4 } },
    { name: { zh: '实时优先', en: 'HC priority' }, params: { period: 9, reserve: 8, burstLoad: 40 } },
  ],
  action: { zh: '注入流量洪峰', en: 'Inject traffic surge' },
} satisfies Meta
