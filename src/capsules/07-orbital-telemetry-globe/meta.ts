import type { Meta } from '../types'

export default {
  id: 'orbital-telemetry-globe',
  component: 'OrbitalTelemetryGlobe',
  order: 6,
  size: '1x1',
  category: 'spatial',
  engine: 'Three.js',
  title: { zh: '轨道粒子遥测地球', en: 'Orbital Telemetry Globe' },
  description: {
    zh: '在球面点阵上追踪全球信源、节点负载与跨洋数据包。',
    en: 'Trace node load and intercontinental packets on a spherical point lattice.',
  },
  principle: {
    zh: '斐波那契球面采样产生 4,608 个点，奇偶规则判定大陆。按数据顺序连接相邻城市，在大圆平面内拟合分段二次贝塞尔曲线。沿参数揭示光带并衰减尾迹，广播波以恒定角速度掠过球面。',
    en: 'A Fibonacci sphere distributes 4,608 samples. Polygon parity separates land from sea. Consecutive records form a closed tour. Piecewise quadratic Béziers in great-circle planes grow from each origin, with tapered trails following each packet. A broadcast front sweeps the globe at constant angular speed.',
  },
  hint: {
    zh: '拖动地球，悬停查看负载，点击城市发起广播。',
    en: 'Drag the globe, hover for load, click a city to broadcast.',
  },
  controls: {
    spin: {
      label: { zh: '自转角速度', en: 'Spin (rad/s)' },
      type: 'number',
      min: -0.4,
      max: 0.4,
      step: 0.002,
      default: 0.088,
    },
    altitude: {
      label: { zh: '航线拱高', en: 'Arc altitude' },
      type: 'number',
      min: 0.1,
      max: 1,
      step: 0.01,
      default: 0.65,
    },
    packetSpeed: {
      label: { zh: '数据包速率', en: 'Packet rate' },
      type: 'number',
      min: 0.05,
      max: 1.2,
      step: 0.01,
      default: 0.35,
    },
    landColor: { label: { zh: '陆地点阵', en: 'Land tint' }, type: 'color', default: '#1855d8' },
    graticule: { label: { zh: '经纬网', en: 'Graticule' }, type: 'boolean', default: true },
  },
  presets: [
    {
      name: { zh: '航迹', en: 'Transit' },
      params: { spin: 0.088, altitude: 0.65, packetSpeed: 0.35, landColor: '#1855d8', graticule: true },
    },
    {
      name: { zh: '极光', en: 'Aurora' },
      params: { spin: 0.05, altitude: 0.89, packetSpeed: 0.23, landColor: '#6430d6', graticule: false },
    },
    {
      name: { zh: '低轨', en: 'Low orbit' },
      params: { spin: -0.125, altitude: 0.15, packetSpeed: 0.85, landColor: '#057760', graticule: true },
    },
  ],
  data: [
    { city: 'London', lat: 51.51, lon: -0.13, load: 82 },
    { city: 'New York', lat: 40.71, lon: -74.01, load: 70 },
    { city: 'Paris', lat: 48.86, lon: 2.35, load: 92 },
    { city: 'São Paulo', lat: -23.55, lon: -46.63, load: 66 },
    { city: 'Lagos', lat: 6.45, lon: 3.39, load: 89 },
    { city: 'Istanbul', lat: 41.01, lon: 28.98, load: 62 },
    { city: 'Singapore', lat: 1.35, lon: 103.82, load: 95 },
    { city: 'Cape Town', lat: -33.92, lon: 18.42, load: 45 },
    { city: 'Sydney', lat: -33.87, lon: 151.21, load: 56 },
    { city: 'Shanghai', lat: 31.23, lon: 121.47, load: 98 },
    { city: 'Seattle', lat: 47.61, lon: -122.32, load: 73 },
    { city: 'Tokyo', lat: 35.68, lon: 139.69, load: 64 },
    { city: 'Dubai', lat: 25.2, lon: 55.27, load: 47 },
    { city: 'Reykjavík', lat: 64.15, lon: -21.94, load: 54 },
  ],
  dataType: '{ city: string; lat: number; lon: number; load: number }[]',
  validate: (value) =>
    Array.isArray(value) &&
    value.length >= 2 &&
    value.length <= 80 &&
    value.every(
      (v) =>
        v &&
        typeof v.city === 'string' &&
        v.city.trim() &&
        v.city.length <= 48 &&
        Number.isFinite(v.lat) &&
        Math.abs(v.lat) <= 90 &&
        Number.isFinite(v.lon) &&
        Math.abs(v.lon) <= 180 &&
        Number.isFinite(v.load) &&
        v.load >= 0 &&
        v.load <= 100,
    ),
  action: { zh: '触发全球广播脉冲', en: 'Broadcast pulse' },
} satisfies Meta
