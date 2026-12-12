import type { Meta, Lang, Params } from './types'

export function defaults(meta: Meta): Params {
  return Object.fromEntries(Object.entries(meta.controls).map(([k, v]) => [k, v.default]))
}
export function propsTable(meta: Meta, lang: Lang = 'en') {
  const zh = lang === 'zh'
  const rows = [
    ['theme', "'light' | 'dark'", 'light', zh ? '光学模式' : 'Optical mode'],
    ['lang', "'zh' | 'en'", 'zh', zh ? '标签语言' : 'Label language'],
    ['runState', "'active' | 'ambient' | 'paused'", 'active', zh ? '渲染预算' : 'Frame budget'],
    ['maxDpr', 'number', '2 / 1.25 (ambient)', zh ? '像素密度上限' : 'Pixel ratio cap'],
    ['timeScale', 'number', '1', zh ? '时间倍率' : 'Simulation speed'],
    [
      'onTelemetry',
      '(stats: {fps: number, metric: string}) => void',
      '—',
      zh ? '每半秒采样' : 'Half-second samples',
    ],
  ]
  if (meta.engine === 'Three.js' || meta.engine === 'WebGL2') {
    rows.push(['onReady', '() => void', '—', zh ? '首次绘制完成' : 'First frame rendered'])
  }
  for (const [name, control] of Object.entries(meta.controls)) {
    const type =
      control.type === 'select'
        ? Object.keys(control.options)
            .map((s) => "'" + s + "'")
            .join(' | ')
        : control.type === 'color'
          ? 'string (#RRGGBB)'
          : control.type === 'number'
            ? 'number [' + control.min + ', ' + control.max + ']'
            : control.type
    rows.push([name, type, String(control.default), control.label[lang]])
  }
  if (meta.data)
    rows.push([
      'data',
      meta.dataType ?? 'unknown[]',
      zh ? '内置样本' : 'sample',
      zh ? '输入数据' : 'Input records',
    ])
  if (meta.action)
    rows.push([
      'action',
      'number',
      '0',
      meta.action[lang] + (zh ? '（递增触发）' : ' (increment to trigger)'),
    ])
  if (meta.controls.progress)
    rows.push([
      'onProgressChange',
      '(progress: number) => void',
      '—',
      zh ? '拆解进度回调' : 'Scrub progress callback',
    ])
  if (meta.controls.zoom)
    rows.push(['onZoomChange', '(level: number) => void', '—', zh ? '缩放回调' : 'Zoom callback'])
  return [
    zh ? '| 属性 | 类型 | 默认值 | 说明 |' : '| Prop | Type | Default | Purpose |',
    '|---|---|---|---|',
    ...rows.map((row) => '| ' + row.map((s) => s.replaceAll('|', '\\|')).join(' | ') + ' |'),
  ].join('\n')
}
export function usage(meta: Meta, params: Params = {}, data?: unknown[]) {
  const props = Object.entries<unknown>({
    ...params,
    ...(data && JSON.stringify(data) !== JSON.stringify(meta.data) ? { data } : {}),
  })
    .filter(
      ([k, v]) =>
        v !== (meta.controls[k]?.default ?? ({ theme: 'light', lang: 'zh', timeScale: 1 } as Params)[k]),
    )
    .map(([k, v]) => k + '=' + (typeof v === 'string' ? JSON.stringify(v) : '{' + JSON.stringify(v) + '}'))
  const sep = props.join(' ').length > 70 ? '\n  ' : ' '
  return (
    '<' + meta.component + (props.length ? sep + props.join(sep) : '') + (sep === ' ' ? ' ' : '\n') + '/>'
  )
}
export function prompt(meta: Meta, lang: Lang, jsx: string) {
  return [
    lang === 'zh'
      ? '请将以下独立 React 19 + TypeScript 组件接入项目。'
      : 'Integrate this standalone component into a React 19 + TypeScript project.',
    meta.component + ' · ' + meta.engine + ' — ' + meta.description[lang],
    meta.principle[lang],
    meta.hint[lang],
    lang === 'zh'
      ? '父容器需要明确尺寸。浅色采用宝石色与标准透明混合，暗色采用自发光。悬停启用 active，可见但闲置用 ambient（30 FPS，DPR ≤ 1.25），后台暂停，离屏卸载。'
      : 'Size the parent explicitly. Use jewel tones and alpha in light mode, emissive highlights in dark mode. Use active on hover, ambient at rest (30 FPS, DPR ≤ 1.25), pause hidden tabs and unmount offscreen.',
    propsTable(meta, lang),
    jsx,
  ].join('\n\n')
}
