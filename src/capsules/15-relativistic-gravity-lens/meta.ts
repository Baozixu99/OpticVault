import type { Meta } from '../types'
export default {
  id: 'relativistic-gravity-lens',
  component: 'RelativisticGravityLens',
  order: 15,
  size: '1x1',
  category: 'optics',
  engine: 'WebGL2',
  title: {
    zh: '相对论引力透镜与吸积盘',
    en: 'Relativistic Gravity Lens',
  },
  description: {
    zh: '扭曲的天球经纬线环绕水晶光环，转入深色可见吸积盘的多重像。',
    en: 'A crystal lens warps the celestial grid. Dark mode reveals multiple images of the accretion disk.',
  },
  principle: {
    zh: '在每条光线的轨道平面内，对 u = Rs/r 的史瓦西零测地线方程做蛙跳积分。按穿过吸积盘的先后次序合成多重像，根据局域轨道速度和引力红移计算多普勒增亮。',
    en: 'A leapfrog integrator traces Schwarzschild null geodesics using u = Rs/r. Successive disk crossings give multiple images. Local orbital velocity and gravitational redshift set the observed brightness.',
  },
  hint: {
    zh: '水平拖动调节史瓦西半径，向上拖动提高观测仰角。',
    en: 'Drag horizontally to change the Schwarzschild radius, or upward to raise the viewing angle.',
  },
  controls: {
    radius: {
      label: {
        zh: '史瓦西半径',
        en: 'Schwarzschild radius',
      },
      type: 'number',
      default: 0.119,
      min: 0.06,
      max: 0.235,
      step: 0.001,
    },
    elevation: {
      label: {
        zh: '观测仰角 °',
        en: 'Elevation °',
      },
      type: 'number',
      default: 11,
      min: 2,
      max: 81,
      step: 1,
    },
    spin: {
      label: {
        zh: '角速度',
        en: 'Angular speed',
      },
      type: 'number',
      default: 0.8,
      min: -2,
      max: 2,
      step: 0.05,
    },
    extent: {
      label: {
        zh: '盘外缘 / Rs',
        en: 'Disk edge / Rs',
      },
      type: 'number',
      default: 11,
      min: 6,
      max: 18,
      step: 0.25,
    },
    beaming: {
      label: {
        zh: '多普勒增亮',
        en: 'Doppler beaming',
      },
      type: 'boolean',
      default: true,
    },
    grid: {
      label: {
        zh: '天球网格',
        en: 'Celestial grid',
      },
      type: 'boolean',
      default: true,
    },
  },
  presets: [
    {
      name: {
        zh: '光子环',
        en: 'Photon ring',
      },
      params: {
        radius: 0.119,
        elevation: 11,
        spin: 0.8,
        extent: 11,
        beaming: true,
        grid: true,
      },
    },
    {
      name: {
        zh: '掠过盘面',
        en: 'Edge-on',
      },
      params: {
        radius: 0.154,
        elevation: 4,
        spin: 1.2,
        extent: 10,
        beaming: true,
        grid: false,
      },
    },
    {
      name: {
        zh: '极轴观测',
        en: 'Polar view',
      },
      params: {
        radius: 0.089,
        elevation: 69,
        spin: 0.45,
        extent: 13,
        beaming: true,
        grid: true,
      },
    },
  ],
} satisfies Meta
