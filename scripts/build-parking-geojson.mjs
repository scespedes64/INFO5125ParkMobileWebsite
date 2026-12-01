import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const osmPath = process.argv[2]
if (!osmPath) {
  console.error('Usage: node scripts/build-parking-geojson.mjs <map.osm>')
  process.exit(1)
}

const xml = readFileSync(osmPath, 'utf8')

const nodes = new Map()
for (const match of xml.matchAll(/<node id="(\d+)"[^>]* lat="([^"]+)" lon="([^"]+)"/g)) {
  nodes.set(match[1], [Number(match[3]), Number(match[2])])
}

function tagsOf(block) {
  const tags = {}
  for (const tag of block.matchAll(/<tag k="([^"]+)" v="([^"]*)"/g)) {
    tags[tag[1]] = tag[2]
      .replaceAll('&amp;', '&')
      .replaceAll('&quot;', '"')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
  }
  return tags
}

function ringFromRefs(refs) {
  const ring = []
  for (const ref of refs) {
    const coord = nodes.get(ref)
    if (coord) ring.push(coord)
  }
  if (ring.length < 4) return null
  const first = ring[0]
  const last = ring[ring.length - 1]
  if (first[0] !== last[0] || first[1] !== last[1]) return null
  return ring
}

const ways = new Map()
for (const match of xml.matchAll(/<way id="(\d+)"[\s\S]*?<\/way>/g)) {
  const id = match[1]
  const block = match[0]
  const refs = [...block.matchAll(/<nd ref="(\d+)"/g)].map((nd) => nd[1])
  ways.set(id, { id, tags: tagsOf(block), refs })
}

const features = []

function pushFeature(id, osmType, tags, coordinates) {
  if (!coordinates) return
  if (areaM2(coordinates) < 200) return
  features.push({
    type: 'Feature',
    id: `${osmType}/${id}`,
    properties: {
      osmId: id,
      osmType,
      name: tags.name || null,
      parking: tags.parking || null,
      access: tags.access || null,
      fee: tags.fee || null,
      source: 'OpenStreetMap',
      license: 'ODbL',
    },
    geometry: { type: 'Polygon', coordinates: [coordinates] },
  })
}

function excluded(tags) {
  if (tags.amenity !== 'parking' && tags.building !== 'parking') return true
  if (tags.access === 'private') return true
  if ((tags.name || '').toLowerCase().includes('loading dock')) return true
  return false
}

for (const way of ways.values()) {
  if (excluded(way.tags)) continue
  pushFeature(way.id, 'way', way.tags, ringFromRefs(way.refs))
}

for (const match of xml.matchAll(/<relation id="(\d+)"[\s\S]*?<\/relation>/g)) {
  const id = match[1]
  const block = match[0]
  const tags = tagsOf(block)
  if (excluded(tags)) continue
  const outers = [...block.matchAll(/<member type="way" ref="(\d+)" role="outer"/g)].map((m) => m[1])
  const rings = outers.map((wayId) => ringFromRefs(ways.get(wayId)?.refs || [])).filter(Boolean)
  if (rings.length === 1) pushFeature(id, 'relation', tags, rings[0])
}

const FOREST_HOME = { lat: 42.4503229, lng: -76.4780008 }
const CENTRAL = { lat: 42.44819, lng: -76.48534 }
const HOy = '117133783'
const PETERSON = '107643120'

function centroid(ring) {
  let lat = 0
  let lng = 0
  const n = ring.length - 1
  for (let i = 0; i < n; i += 1) {
    lng += ring[i][0]
    lat += ring[i][1]
  }
  return { lng: lng / n, lat: lat / n }
}

function meters(a, b) {
  const lat0 = (42.448 * Math.PI) / 180
  const x = (a.lng - b.lng) * Math.PI / 180 * 6378137 * Math.cos(lat0)
  const y = (a.lat - b.lat) * Math.PI / 180 * 6378137
  return Math.hypot(x, y)
}

function areaM2(ring) {
  const lat0 = (42.448 * Math.PI) / 180
  const pts = ring.map(([lng, lat]) => [
    lng * Math.PI / 180 * 6378137 * Math.cos(lat0),
    lat * Math.PI / 180 * 6378137,
  ])
  let sum = 0
  for (let i = 0; i < pts.length - 1; i += 1) {
    sum += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]
  }
  return Math.abs(sum) / 2
}

const garden = []
for (const way of ways.values()) {
  if (way.tags.name !== 'Garden Avenue') continue
  for (const ref of way.refs) {
    const coord = nodes.get(ref)
    if (coord) garden.push({ lng: coord[0], lat: coord[1] })
  }
}

const summarized = features.map((feature) => {
  const ring = feature.geometry.coordinates[0]
  const center = centroid(ring)
  const gardenDist = garden.reduce((min, point) => Math.min(min, meters(center, point)), Infinity)
  return {
    osmId: feature.properties.osmId,
    name: feature.properties.name,
    parking: feature.properties.parking,
    center,
    area: areaM2(ring),
    gardenDist,
    centralDist: meters(center, CENTRAL),
    forestDist: meters(center, FOREST_HOME),
  }
})

const forest = summarized
  .filter((lot) => lot.osmId !== HOy && lot.osmId !== PETERSON)
  .filter((lot) => lot.area > 400)
  .sort((a, b) => a.forestDist - b.forestDist)[0]

const aLot = summarized
  .filter((lot) => !lot.name)
  .filter((lot) => lot.osmId !== forest?.osmId)
  .filter((lot) => lot.parking === 'surface')
  .filter((lot) => lot.gardenDist < 100 && lot.area > 500)
  .sort((a, b) => a.centralDist - b.centralDist)[0]

const report = {
  count: features.length,
  gardenPoints: garden.length,
  forestHome: forest,
  aLot,
  nearestForest: summarized.slice().sort((a, b) => a.forestDist - b.forestDist).slice(0, 5),
  nearGarden: summarized
    .filter((lot) => !lot.name && lot.gardenDist < 220)
    .sort((a, b) => a.centralDist - b.centralDist)
    .slice(0, 8),
}

const outDir = join(root, 'src', 'data')
mkdirSync(outDir, { recursive: true })
const collection = {
  type: 'FeatureCollection',
  name: 'Cornell campus parking',
  attribution: 'Lot outlines © OpenStreetMap contributors, ODbL',
  features,
}
writeFileSync(join(outDir, 'parking.geojson'), `${JSON.stringify(collection)}\n`)
console.log(JSON.stringify({ count: features.length, forestHome: forest, aLot }, null, 2))
