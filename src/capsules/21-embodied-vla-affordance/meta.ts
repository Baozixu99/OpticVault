import type { Meta } from '../types'

export default {
  id: 'embodied-vla-affordance',
  component: 'EmbodiedVlaAffordance',
  order: 21,
  size: '2x1',
  category: 'spatial',
  engine: 'Canvas 2D',
  title: { zh: '具身 VLA 可供性场与安全护栏', en: 'VLA Affordance & Guardrails' },
  description: {
    zh: '移动障碍物或目标，观察机械臂如何筛选抓取轨迹。',
    en: 'Move a hazard or a grasp target to inspect closed-loop motion selection.',
  },
  principle: {
    zh: '高斯吸引峰和负势垒生成等高线。在末端与目标间分层随机采样候选轨迹，用 h = 距离平方 − 包络半径平方 检测安全边界，在线段首次接触处截断。按距离、余量和转向代价排序，以滚动时域执行可行分支。这是可视化策略模型，无需外部推理服务。',
    en: 'Gaussian attraction and repulsion produce level sets. Stratified stochastic rollouts are clipped at the first segment root of h = distance² − envelope radius². Length, clearance and steering costs rank feasible branches. A receding horizon drives a planar arm. The policy is procedural and needs no inference service.',
  },
  hint: {
    zh: '拖动红色障碍或绿色目标，观察截断标记',
    en: 'Drag a red obstacle or the green target to change the plan.',
  },
  controls: {
    speed: {
      type: 'number',
      label: { zh: '末端速度', en: 'Tool speed' },
      default: 65,
      min: 20,
      max: 145,
      step: 5,
    },
    spread: {
      type: 'number',
      label: { zh: '采样展宽', en: 'Rollout spread' },
      default: 1,
      min: 0.5,
      max: 1.6,
      step: 0.05,
    },
    dragMode: {
      type: 'select',
      label: { zh: '拖动对象', en: 'Drag control' },
      default: 'auto',
      options: {
        auto: { zh: '就近拾取', en: 'Nearest' },
        hazard: { zh: '障碍物', en: 'Obstacle' },
        goal: { zh: '抓取目标', en: 'Grasp target' },
      },
    },
    contours: { type: 'boolean', label: { zh: '可供性等高线', en: 'Affordance contours' }, default: true },
    drift: {
      type: 'number',
      label: { zh: '障碍扰动', en: 'Obstacle travel' },
      default: 1,
      min: 0,
      max: 1.6,
      step: 0.05,
    },
  },
  presets: [
    { name: { zh: '分支筛选', en: 'Rollouts' }, params: {} },
    { name: { zh: '避障绕行', en: 'Bypass' }, params: { speed: 105, spread: 1.35, drift: 1.45 } },
    { name: { zh: '慢速拾取', en: 'Precision' }, params: { speed: 40, spread: 0.75, drift: 0 } },
  ],
  data: [
    {
      branches: 12,
      guard: 16,
      obstacles: [
        { x: 340, y: 12, radius: 31 },
        { x: 416, y: -108, radius: 19 },
        { x: 265, y: 125, radius: 21 },
      ],
    },
  ],
  dataType: '{branches: number; guard: number; obstacles: {x: number; y: number; radius: number}[]}[]',
  validate: (d: unknown) => {
    const inRange = (n: number, a: number, b: number) => Number.isFinite(n) && n >= a && n <= b
    if (!Array.isArray(d) || d.length !== 1 || !d[0]) return false
    const { branches, guard, obstacles } = d[0]
    return (
      Number.isInteger(branches) &&
      inRange(branches, 4, 36) &&
      inRange(guard, 4, 45) &&
      Array.isArray(obstacles) &&
      obstacles.length > 0 &&
      obstacles.length <= 8 &&
      obstacles.every(
        (o) => !!o && inRange(o.x, 175, 535) && inRange(o.y, -150, 150) && inRange(o.radius, 10, 52),
      )
    )
  },
  action: { zh: '重新采样轨迹', en: 'Resample trajectories' },
} satisfies Meta
