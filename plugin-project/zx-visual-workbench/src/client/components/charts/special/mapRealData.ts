/**
 * Pure data layer for the real China map chart (`chart.map`).
 *
 * Carries the build-time province geometry (`src/assets/geo/china.json`: real
 * DataV province boundaries projected into a 1000×760 viewBox) and a built-in
 * table of major Chinese city coordinates. `prepareMap` splits bound rows into
 * province values (choropleth), city markers, and travel routes, projects city
 * coordinates into viewBox space, and derives the deterministic five-level
 * color-scale bounds. `placeLabels` is a pure collision-free label layout.
 * Nothing here touches the DOM and every function is deterministic.
 */

import chinaJson from '../../../../assets/geo/china.json'
import type { BoundData } from '../../../../shared/transforms'
import { textWidth, truncateToWidth } from '../../../registry/toolkit'
import { textBox } from '../basic/parts'

interface GeoProjection {
  minLng: number
  maxLat: number
  kx: number
  scale: number
  offsetX: number
  offsetY: number
}

interface GeoProvince {
  name: string
  center: [number, number]
  paths: string[]
}

const GEO_PROJECTION: GeoProjection = chinaJson.projection

/** Map viewBox dimensions the province paths are projected into. */
export const VIEW_W = chinaJson.viewBox[2] ?? 1000
export const VIEW_H = chinaJson.viewBox[3] ?? 760

/** All 33 provincial-level units, in asset order. */
export const GEO_PROVINCES: GeoProvince[] = chinaJson.provinces.map(province => ({
  name: province.name,
  center: [province.center[0] ?? 0, province.center[1] ?? 0],
  paths: province.paths,
}))

/** Approximate WGS-84 coordinates of major Chinese cities (~0.01°). */
const CITY_LNG_LAT: [string, number, number][] = [
  ['北京', 116.41, 39.9], ['上海', 121.47, 31.23], ['广州', 113.26, 23.13], ['深圳', 114.06, 22.54],
  ['杭州', 120.16, 30.27], ['南京', 118.8, 32.06], ['成都', 104.07, 30.57], ['重庆', 106.55, 29.56],
  ['武汉', 114.31, 30.59], ['西安', 108.94, 34.34], ['天津', 117.2, 39.08], ['苏州', 120.59, 31.3],
  ['青岛', 120.38, 36.07], ['长沙', 112.94, 28.23], ['郑州', 113.63, 34.75], ['合肥', 117.23, 31.82],
  ['福州', 119.3, 26.07], ['厦门', 118.09, 24.48], ['济南', 117.0, 36.68], ['沈阳', 123.43, 41.81],
  ['大连', 121.61, 38.91], ['哈尔滨', 126.53, 45.8], ['长春', 125.32, 43.82], ['石家庄', 114.51, 38.04],
  ['太原', 112.55, 37.87], ['南昌', 115.86, 28.68], ['贵阳', 106.63, 26.65], ['昆明', 102.83, 24.88],
  ['南宁', 108.37, 22.82], ['海口', 110.2, 20.04], ['兰州', 103.83, 36.06], ['西宁', 101.78, 36.62],
  ['乌鲁木齐', 87.62, 43.83], ['拉萨', 91.17, 29.65], ['呼和浩特', 111.75, 40.84], ['银川', 106.23, 38.49],
  ['宁波', 121.54, 29.87], ['无锡', 120.31, 31.49], ['佛山', 113.12, 23.02], ['东莞', 113.75, 23.02],
  ['珠海', 113.58, 22.27], ['温州', 120.7, 28.0], ['泉州', 118.68, 24.87], ['烟台', 121.45, 37.46],
  ['洛阳', 112.45, 34.62], ['常州', 119.97, 31.81], ['香港', 114.17, 22.32], ['澳门', 113.54, 22.2],
  ['台北', 121.57, 25.03], ['徐州', 117.18, 34.26], ['唐山', 118.18, 39.64], ['嘉兴', 120.75, 30.76],
  ['绍兴', 120.58, 30.0], ['台州', 121.43, 28.66], ['潍坊', 119.16, 36.71], ['汕头', 116.68, 23.35],
  ['三亚', 109.51, 18.25], ['咸阳', 108.71, 34.33],
]

/** Projects WGS-84 coordinates into the china.json viewBox frame. */
export function projectLngLat(lng: number, lat: number): [number, number] {
  return [
    (lng - GEO_PROJECTION.minLng) * GEO_PROJECTION.kx * GEO_PROJECTION.scale + GEO_PROJECTION.offsetX,
    (GEO_PROJECTION.maxLat - lat) * GEO_PROJECTION.scale + GEO_PROJECTION.offsetY,
  ]
}

export function unprojectLngLat(x: number, y: number): [number, number] {
  return [
    GEO_PROJECTION.minLng + (x - GEO_PROJECTION.offsetX) / (GEO_PROJECTION.kx * GEO_PROJECTION.scale),
    GEO_PROJECTION.maxLat - (y - GEO_PROJECTION.offsetY) / GEO_PROJECTION.scale,
  ]
}

/** Built-in city coordinates projected into viewBox space. */
export const CITY_POINT: Record<string, [number, number]> = Object.fromEntries(
  CITY_LNG_LAT.map(([name, lng, lat]) => [name, projectLngLat(lng, lat)]),
)

const PROVINCE_NAMES = new Set(GEO_PROVINCES.map(province => province.name))
const PROVINCE_SUFFIXES = ['维吾尔自治区', '壮族自治区', '回族自治区', '特别行政区', '自治区', '省', '市']

/** Normalizes `广东省`/`内蒙古自治区`/`北京市` style names to the asset's short names. */
export function normalizeProvinceName(raw: string): string {
  const name = raw.trim()
  if (PROVINCE_NAMES.has(name)) return name
  for (const suffix of PROVINCE_SUFFIXES) {
    if (name.endsWith(suffix)) {
      const base = name.slice(0, name.length - suffix.length)
      return PROVINCE_NAMES.has(base) ? base : name
    }
  }
  return name
}

export interface MapLevel {
  lo: number
  hi: number
}

export type MapColorScale = 'blue' | 'green'

const RAMP_FROM = '#2b2f36'
const RAMP_TO: Record<MapColorScale, string> = { blue: '#2879ef', green: '#00c653' }
const RAMP_STEPS = [0.25, 0.45, 0.65, 0.85, 1]

function parseHex(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function mixHex(from: string, to: string, t: number): string {
  const a = parseHex(from)
  const b = parseHex(to)
  const channel = (index: number): string =>
    Math.round(a[index] + (b[index] - a[index]) * t).toString(16).padStart(2, '0')
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

/** Five-level scale color: level 1 muted → level 5 accent, deterministic per scale. */
export function levelColor(level: number, scale: MapColorScale): string {
  const step = RAMP_STEPS[Math.max(1, Math.min(5, Math.round(level))) - 1] ?? 1
  return mixHex(RAMP_FROM, RAMP_TO[scale], step)
}

/** Color of a 0-based level index; a single-level scale uses level-1 color. */
export function levelColorOf(index: number, count: number, scale: MapColorScale): string {
  return levelColor(count === 1 ? 1 : index + 1, scale)
}

/** Equal-width five-level bounds of `[min,max]`; degenerate input keeps one level. */
export function levelBounds(min: number, max: number): MapLevel[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [{ lo: min, hi: min }]
  const out: MapLevel[] = []
  for (let k = 0; k < 5; k += 1) {
    out.push({ lo: min + ((max - min) * k) / 5, hi: min + ((max - min) * (k + 1)) / 5 })
  }
  return out
}

/** 0-based level index of `value` within the bounds; values above the top land on the last level. */
export function levelIndexOf(value: number, levels: MapLevel[]): number {
  for (let k = 0; k < levels.length; k += 1) {
    if (value <= levels[k].hi) return k
  }
  return Math.max(0, levels.length - 1)
}

export interface MapProvince {
  name: string
  center: [number, number]
  paths: string[]
  value: number
  hasValue: boolean
  /** 0-based index into `MapData.levels`; ignored when `hasValue` is false. */
  level: number
  percent: number
}

export interface MapCity {
  name: string
  /** Projected viewBox coordinates. */
  x: number
  y: number
  value: number
  /** Base marker radius in px (3–10 before config scaling). */
  radius: number
}

export interface MapRoute {
  source: string
  target: string
  value: number
  /** Projected viewBox coordinates of both endpoints. */
  sx: number
  sy: number
  tx: number
  ty: number
  /** Normalized 0–1 weight for the 0.8–3px stroke width. */
  weight: number
}

export interface MapData {
  provinces: MapProvince[]
  cities: MapCity[]
  routes: MapRoute[]
  levels: MapLevel[]
  total: number
  hasProvinceData: boolean
  /** Row labels dropped because no boundary or coordinate matched. */
  skipped: string[]
}

function radiusOf(size: number, min: number, max: number): number {
  return 3 + (max > min ? ((size - min) / (max - min)) * 7 : 3.5)
}

/**
 * Splits bound rows by the literal `type` column (`province` default, `city`,
 * `route`) and projects them into viewBox space. Province values aggregate by
 * short province name, city values by city name; every route row stays its own
 * arc. Route endpoints resolve through `mapping.relation`/`mapping.node` first
 * and the literal `source`/`target` columns after (chart.graph convention).
 */
export function prepareMap(bound: BoundData, _config: Record<string, unknown>): MapData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const seriesField = bound.mapping.series
  const labelField = bound.mapping.label
  const sizeField = bound.mapping.size
  const typeField = bound.mapping['type'] ?? 'type'
  const sourceField = bound.mapping.relation ?? bound.mapping.source ?? 'source'
  const targetField = bound.mapping.node ?? bound.mapping.target ?? 'target'
  const skipped: string[] = []
  const provinceValues = new Map<string, number>()
  const cityValues = new Map<string, number>()
  const citySizes = new Map<string, number>()
  const cityOrder: string[] = []
  const routeRows: { source: string; target: string; value: number }[] = []
  const valueOf = (row: Record<string, unknown>): number => {
    const direct = valueField === undefined ? NaN : Number(row[valueField])
    if (Number.isFinite(direct)) return direct
    const alternate = seriesField === undefined ? NaN : Number(row[seriesField])
    return Number.isFinite(alternate) ? alternate : 0
  }

  for (const row of bound.rows) {
    const kind = String(row[typeField] ?? 'province')
    if (kind === 'city') {
      const name = labelField === undefined ? '' : String(row[labelField] ?? '').trim()
      if (name === '' || CITY_POINT[name] === undefined) {
        skipped.push(name === '' ? '(无城市名)' : name)
        continue
      }
      if (!cityValues.has(name)) cityOrder.push(name)
      cityValues.set(name, (cityValues.get(name) ?? 0) + valueOf(row))
      const size = sizeField === undefined ? NaN : Number(row[sizeField])
      if (Number.isFinite(size)) citySizes.set(name, size)
    } else if (kind === 'route') {
      const source = String(row[sourceField] ?? '').trim()
      const target = String(row[targetField] ?? '').trim()
      if (source === '' || target === '' || CITY_POINT[source] === undefined || CITY_POINT[target] === undefined) {
        skipped.push(`${source === '' ? '?' : source}→${target === '' ? '?' : target}`)
        continue
      }
      routeRows.push({ source, target, value: valueOf(row) })
    } else {
      const raw = categoryField === undefined ? '' : String(row[categoryField] ?? '').trim()
      const name = normalizeProvinceName(raw)
      if (raw === '' || !PROVINCE_NAMES.has(name)) {
        skipped.push(raw === '' ? '(无省份名)' : raw)
        continue
      }
      provinceValues.set(name, (provinceValues.get(name) ?? 0) + valueOf(row))
    }
  }

  const provinceTotal = [...provinceValues.values()].reduce((acc, value) => acc + value, 0)
  const provinceList = [...provinceValues.values()]
  const min = provinceList.length === 0 ? 0 : Math.min(...provinceList)
  const max = provinceList.length === 0 ? 0 : Math.max(...provinceList)
  const levels = levelBounds(min, max)
  const provinces: MapProvince[] = GEO_PROVINCES.map(province => {
    const value = provinceValues.get(province.name)
    return {
      name: province.name,
      center: province.center,
      paths: province.paths,
      value: value ?? 0,
      hasValue: value !== undefined,
      level: value === undefined ? 0 : levelIndexOf(value, levels),
      percent: value !== undefined && provinceTotal > 0 ? (value / provinceTotal) * 100 : 0,
    }
  })

  const cityEntries = cityOrder.map(name => {
    const point = CITY_POINT[name]
    return { name, x: point[0], y: point[1], value: cityValues.get(name) ?? 0, size: citySizes.get(name) ?? cityValues.get(name) ?? 0 }
  })
  const sizes = cityEntries.map(entry => entry.size)
  const sizeMin = sizes.length === 0 ? 0 : Math.min(...sizes)
  const sizeMax = sizes.length === 0 ? 0 : Math.max(...sizes)
  const cities: MapCity[] = cityEntries.map(entry => ({
    name: entry.name,
    x: entry.x,
    y: entry.y,
    value: entry.value,
    radius: radiusOf(entry.size, sizeMin, sizeMax),
  }))

  const routeValues = routeRows.map(row => row.value)
  const routeMin = routeValues.length === 0 ? 0 : Math.min(...routeValues)
  const routeMax = routeValues.length === 0 ? 0 : Math.max(...routeValues)
  const routes: MapRoute[] = routeRows.map(row => {
    const from = CITY_POINT[row.source]
    const to = CITY_POINT[row.target]
    return {
      source: row.source,
      target: row.target,
      value: row.value,
      sx: from[0],
      sy: from[1],
      tx: to[0],
      ty: to[1],
      weight: routeMax > routeMin ? (row.value - routeMin) / (routeMax - routeMin) : 0.5,
    }
  })

  return {
    provinces,
    cities,
    routes,
    levels,
    total: provinceTotal,
    hasProvinceData: provinceValues.size > 0,
    skipped,
  }
}

/**
 * Quadratic control point above the chord midpoint: the arc height scales with
 * the endpoint distance and the point is clamped inside the canvas so the whole
 * arc stays on screen.
 */
export function arcControl(from: [number, number], to: [number, number], width: number, height: number): [number, number] {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const dist = Math.sqrt(dx * dx + dy * dy) || 1
  const lift = dist * 0.22
  const cx = (from[0] + to[0]) / 2 + (-dy / dist) * lift
  const cy = (from[1] + to[1]) / 2 + (dx / dist) * lift
  return [Math.max(0.5, Math.min(width - 0.5, cx)), Math.max(0.5, Math.min(height - 0.5, cy))]
}

export interface LabelItem {
  key: string
  text: string
  /** Anchor point in screen px (marker or province center). */
  cx: number
  cy: number
  radius: number
  fontSize: number
}

export interface LabelBox {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface PlacedLabel extends LabelItem {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
}

function overlaps(a: LabelBox, b: LabelBox): boolean {
  return a.x0 + 0.5 < b.x1 && b.x0 + 0.5 < a.x1 && a.y0 + 0.5 < b.y1 && b.y0 + 0.5 < a.y1
}

function fitCandidate(item: LabelItem, x: number, y: number, anchor: PlacedLabel['anchor'], width: number, height: number): PlacedLabel | null {
  const text = truncateToWidth(item.text, width - 2, item.fontSize)
  if (text === '') return null
  const w = textWidth(text, item.fontSize)
  const clampedX = anchor === 'start'
    ? Math.max(1, Math.min(x, width - w - 1))
    : anchor === 'end'
      ? Math.max(w + 1, Math.min(x, width - 1))
      : Math.max(w / 2 + 1, Math.min(x, width - w / 2 - 1))
  const clampedY = Math.max(item.fontSize, Math.min(y, height - 2))
  return { ...item, text, x: clampedX, y: clampedY, anchor }
}

/**
 * Greedy collision-free label placement: each label tries right, left, above,
 * and below its anchor, clamps to the canvas edge, truncates to fit, and is
 * dropped when every candidate collides with a placed label or an obstacle.
 * Order is preserved, so the layout is deterministic.
 */
export function placeLabels(items: LabelItem[], obstacles: LabelBox[], width: number, height: number): PlacedLabel[] {
  const placed: LabelBox[] = [...obstacles]
  const out: PlacedLabel[] = []
  for (const item of items) {
    const candidates: Array<[number, number, PlacedLabel['anchor']]> = [
      [item.cx + item.radius + 3, item.cy + item.fontSize * 0.35, 'start'],
      [item.cx - item.radius - 3, item.cy + item.fontSize * 0.35, 'end'],
      [item.cx, item.cy - item.radius - 3, 'middle'],
      [item.cx, item.cy + item.radius + item.fontSize, 'middle'],
    ]
    for (const [x, y, anchor] of candidates) {
      const label = fitCandidate(item, x, y, anchor, width, height)
      if (label === null) continue
      const box = textBox(label.x, label.y, label.text, label.fontSize, label.anchor)
      if (box.x0 < 0.5 || box.x1 > width - 0.5 || box.y0 < 0.5 || box.y1 > height - 0.5) continue
      if (placed.some(other => overlaps(box, other))) continue
      placed.push(box)
      out.push(label)
      break
    }
  }
  return out
}
