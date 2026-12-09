/**
 * Geo preprocessing (development-time only): converts the DataV China province
 * GeoJSON into a compact projected asset the map component renders offline.
 * Run: node scripts/build-geo.mjs [.geo-raw.json] → src/assets/geo/china.json
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const pluginRoot = resolve(import.meta.dirname, '..')
const input = process.argv[2] ?? join(pluginRoot, '.geo-raw.json')
const output = join(pluginRoot, 'src/assets/geo/china.json')
const raw = JSON.parse(readFileSync(input, 'utf8'))

const VIEW_W = 1000
const VIEW_H = 760
const LAT_REF = 35
const KX = Math.cos((LAT_REF * Math.PI) / 180)

let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity
for (const feature of raw.features) collectBounds(feature.geometry)
function collectBounds(geometry) {
  if (geometry === null || geometry === undefined) return
  if (geometry.type === 'Polygon') scan(geometry.coordinates)
  else if (geometry.type === 'MultiPolygon') for (const poly of geometry.coordinates) scan(poly)
  function scan(rings) {
    for (const ring of rings) for (const [lng, lat] of ring) {
      if (lng < minLng) minLng = lng
      if (lng > maxLng) maxLng = lng
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
  }
}

const spanX = (maxLng - minLng) * KX
const spanY = maxLat - minLat
const scale = Math.min(VIEW_W / spanX, VIEW_H / spanY)
const offsetX = (VIEW_W - spanX * scale) / 2
const offsetY = (VIEW_H - spanY * scale) / 2

function project(lng, lat) {
  return [
    Math.round(((lng - minLng) * KX * scale + offsetX) * 10) / 10,
    Math.round(((maxLat - lat) * scale + offsetY) * 10) / 10,
  ]
}

/** Drops rings that project below ~2px, keeps the dominant rings per polygon. */
function ringPath(ring) {
  const points = ring.map(([lng, lat]) => project(lng, lat))
  let area = 0
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i]
    const [x2, y2] = points[(i + 1) % points.length]
    area += x1 * y2 - x2 * y1
  }
  if (Math.abs(area) / 2 < 3) return null
  return `M${points.map(([x, y]) => `${x},${y}`).join('L')}Z`
}

const provinces = []
for (const feature of raw.features) {
  const name = String(feature.properties?.name ?? '')
    .replace(/壮族|回族|维吾尔/gu, '')
    .replace(/(省|市|自治区|特别行政区)$/u, '')
  if (name === '' || name === '南海诸岛') continue
  const geometry = feature.geometry
  const paths = []
  const push = rings => {
    for (const ring of rings) {
      const path = ringPath(ring)
      if (path !== null) paths.push(path)
    }
  }
  if (geometry?.type === 'Polygon') push(geometry.coordinates)
  else if (geometry?.type === 'MultiPolygon') for (const poly of geometry.coordinates) push(poly)
  if (paths.length === 0) continue
  const centerSource = feature.properties?.center ?? feature.properties?.centroid
  const center = Array.isArray(centerSource) && centerSource.length === 2
    ? project(centerSource[0], centerSource[1])
    : paths.length > 0 ? [0, 0] : null
  provinces.push({ name, center, paths })
}

mkdirSync(dirname(output), { recursive: true })
const asset = {
  viewBox: [0, 0, VIEW_W, VIEW_H],
  projection: { minLng, maxLat, kx: KX, scale, offsetX, offsetY },
  provinces,
}
writeFileSync(output, `${JSON.stringify(asset)}\n`)
const size = JSON.stringify(asset).length
console.log(`provinces: ${provinces.length}, rings: ${provinces.reduce((n, p) => n + p.paths.length, 0)}, bytes: ${String(size)}`)
console.log(`written: ${output}`)
