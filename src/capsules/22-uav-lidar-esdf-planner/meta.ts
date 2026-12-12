import type { Meta } from '../types'
export default {
  id: 'uav-lidar-esdf-planner',
  component: 'UavLidarEsdfPlanner',
  order: 22,
  size: '2x2',
  engine: 'Three.js',
  category: 'spatial',
  title: { zh: '无人机 LiDAR 避障规划', en: 'LiDAR Flight Planner' },
  description: {
    zh: '在三维柱阵和拱门间巡航。向航线投放障碍，观察激光回波、体素与安全走廊依次更新。',
    en: 'Fly among pillars and gates. Drop an obstacle to see laser returns, occupied voxels and a revised flight corridor.',
  },
  principle: {
    zh: '多仰角射线求交并写入六层八叉树。新障碍首次回波触发欧氏有向距离场更新，三维 A* 生成控制点，三次 B 样条按弧长重采样并校验净空。机身倾角由加速度与重力合成。JSON 的 span 指定拱门两柱间距。',
    en: 'Multi-elevation returns populate a six-level octree. On detection, an updated Euclidean signed distance field guides 3D A*. Cubic B-splines are checked for clearance and traversed by arc length. Acceleration and gravity determine body tilt. Optional span sets the gate width.',
  },
  hint: {
    zh: '拖动环视，按住 Ctrl / ⌘ 滚轮切换至机载视角，点击地面向航线前方投放障碍。',
    en: 'Drag to orbit. Ctrl / ⌘ + wheel enters the onboard view. Click the ground to raise a pillar ahead.',
  },
  controls: {
    zoom: {
      label: { zh: '镜头层级', en: 'Camera level' },
      type: 'number',
      min: 1,
      max: 3,
      step: 1,
      default: 1,
    },
    speed: {
      label: { zh: '巡航速度 (m/s)', en: 'Cruise speed (m/s)' },
      type: 'number',
      min: 0.55,
      max: 3,
      step: 0.05,
      default: 1.65,
    },
    azimuths: {
      label: { zh: '每圈方位采样', en: 'Azimuth samples' },
      type: 'number',
      min: 40,
      max: 160,
      step: 8,
      default: 96,
    },
    margin: {
      label: { zh: '安全余量 (m)', en: 'Safety margin (m)' },
      type: 'number',
      min: 0.06,
      max: 0.45,
      step: 0.01,
      default: 0.15,
    },
    voxels: { label: { zh: '八叉树体素', en: 'Octree voxels' }, type: 'boolean', default: true },
    corridor: { label: { zh: '安全球走廊', en: 'Flight corridor' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '测绘', en: 'Survey' },
      params: { zoom: 1, speed: 1.65, azimuths: 96, margin: 0.15, voxels: true, corridor: true },
    },
    {
      name: { zh: '近场绕飞', en: 'Pursuit' },
      params: { zoom: 2, speed: 2.65, azimuths: 120, margin: 0.28, voxels: false, corridor: true },
    },
    {
      name: { zh: '机载雷达', en: 'Onboard' },
      params: { zoom: 3, speed: 1.15, azimuths: 160, margin: 0.2, voxels: true, corridor: false },
    },
  ],
  action: { zh: '投放动态障碍柱', en: 'Drop Dynamic Obstacle' },
  data: [
    { x: -5.4, z: -3.3, radius: 0.64, height: 3.35 },
    { x: -4.7, z: 3.7, radius: 0.72, height: 1.95 },
    { x: -1.6, z: 0.38, radius: 0.82, height: 2.83 },
    { x: 0.34, z: -4.1, radius: 0.37, height: 3.2, span: 3.65 },
    { x: 2.36, z: -0.75, radius: 0.73, height: 3.94 },
    { x: 5.83, z: -3.22, radius: 0.61, height: 2.22 },
    { x: 4.66, z: 3.19, radius: 0.78, height: 2.55 },
    { x: 0.05, z: 4.3, radius: 0.47, height: 1.28 },
  ],
  dataType: '{x:number, z:number, radius:number, height:number, span?:number}[]',
  validate: (a) =>
    Array.isArray(a) &&
    a.length > 0 &&
    a.length <= 16 &&
    a.every(
      (o) =>
        o &&
        [o.x, o.z, o.radius, o.height].every(Number.isFinite) &&
        o.radius >= 0.22 &&
        o.radius <= 1.45 &&
        o.height >= 0.6 &&
        o.height <= 5 &&
        Math.abs(o.x) + o.radius + (o.span ?? 0) * 0.5 <= 8 &&
        Math.abs(o.z) + o.radius <= 6 &&
        (o.span === undefined ||
          (Number.isFinite(o.span) && o.span >= o.radius * 2 + 0.9 && o.span <= 6 && o.height >= 1.75)),
    ),
} satisfies Meta
