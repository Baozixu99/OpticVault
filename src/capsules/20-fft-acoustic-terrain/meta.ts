import type { Meta } from '../types'
export default {
  id: 'fft-acoustic-terrain',
  component: 'FftAcousticTerrain',
  order: 20,
  size: '1x1',
  engine: 'Three.js',
  category: 'spatial',
  title: { zh: '傅里叶声学地形', en: 'Fourier Terrain' },
  description: {
    zh: '四十八道频谱丝带缓缓后移，低频脉搏和高次谐波在对数频率轴上抬升为山脊。',
    en: 'Forty-eight ribbons trace low pulses and upper harmonics as moving ridges across a logarithmic frequency axis.',
  },
  principle: {
    zh: '默认叠加三个基频的谐波包络与节拍瞬态。点击开启麦克风后，浏览器在本机执行 4096 点 FFT，用 144 个对数频带的能量驱动同一历史环形缓冲。静音时平滑回落至合成信号。',
    en: 'Three harmonic series and percussive transients generate the default spectrum. With microphone access, a local 4096-point FFT feeds 144 logarithmic bands into the same history buffer. Silence crossfades to synthesis.',
  },
  hint: {
    zh: '横向拖动旋转视角。实验舱内点击开关麦克风，暂停或离开即释放麦克风。',
    en: 'Drag sideways to orbit. Toggle the microphone in the lab. Pausing or leaving releases it.',
  },
  controls: {
    gain: {
      label: { zh: '频带增益', en: 'Band gain' },
      type: 'number',
      min: 0.3,
      max: 2,
      step: 0.05,
      default: 1,
    },
    rate: {
      label: { zh: '滚动速率（行/秒）', en: 'Scroll (rows/s)' },
      type: 'number',
      min: 4,
      max: 30,
      step: 1,
      default: 14,
    },
    bpm: {
      label: { zh: '合成节拍 (BPM)', en: 'Synth tempo (BPM)' },
      type: 'number',
      min: 44,
      max: 180,
      step: 1,
      default: 94,
    },
    elevation: {
      label: { zh: '仰角 (°)', en: 'Elevation (°)' },
      type: 'number',
      min: 18,
      max: 60,
      step: 1,
      default: 31,
    },
    palette: {
      label: { zh: '光谱色带', en: 'Gradient' },
      type: 'select',
      default: 'opal',
      options: {
        opal: { zh: '蓝欧泊', en: 'Opal' },
        flame: { zh: '琥珀', en: 'Amber' },
        jade: { zh: '玉髓', en: 'Jade' },
      },
    },
  },
  presets: [
    {
      name: { zh: '蓝调', en: 'Blue hour' },
      params: { gain: 1, rate: 14, bpm: 94, elevation: 31, palette: 'opal' },
    },
    {
      name: { zh: '余烬', en: 'Embers' },
      params: { gain: 1.4, rate: 23, bpm: 142, elevation: 23, palette: 'flame' },
    },
    {
      name: { zh: '潮汐', en: 'Tidal' },
      params: { gain: 0.83, rate: 8, bpm: 58, elevation: 47, palette: 'jade' },
    },
  ],
  action: { zh: '开启 / 关闭麦克风', en: 'Toggle microphone' },
} satisfies Meta
