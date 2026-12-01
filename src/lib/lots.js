import { FEATURED_BY_OSM_ID } from '../data/featuredLots.js'

const SERVICE_FEE = 0.45
const RESERVED_ZONES = new Set(['4140', '4131', '4118', '4125'])
const TIERS = ['A', 'Orange', 'Yellow', 'Yellow', 'Daily']

function hash(input) {
  let h = 2166136261
  const text = String(input)
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function unit(id, salt) {
  return (hash(`${id}:${salt}`) % 10000) / 10000
}

export function polygonAreaM2(ring) {
  const lat0 = (42.448 * Math.PI) / 180
  const points = ring.map(([lng, lat]) => [
    ((lng * Math.PI) / 180) * 6378137 * Math.cos(lat0),
    ((lat * Math.PI) / 180) * 6378137,
  ])
  let sum = 0
  for (let i = 0; i < points.length - 1; i += 1) {
    sum += points[i][0] * points[i + 1][1] - points[i + 1][0] * points[i][1]
  }
  return Math.abs(sum) / 2
}

export function centroid(ring) {
  let lat = 0
  let lng = 0
  const count = Math.max(1, ring.length - 1)
  for (let i = 0; i < count; i += 1) {
    lng += ring[i][0]
    lat += ring[i][1]
  }
  return { lng: lng / count, lat: lat / count }
}

function walkMeters(from, to) {
  const lat0 = (((from.lat + to.lat) / 2) * Math.PI) / 180
  const x = ((from.lng - to.lng) * Math.PI) / 180 * 6378137 * Math.cos(lat0)
  const y = ((from.lat - to.lat) * Math.PI) / 180 * 6378137
  return Math.hypot(x, y) * 1.25
}

export function walkMinutes(lot, destination) {
  return Math.max(1, Math.round(walkMeters(lot, destination) / 80))
}

function tierMeta(tier) {
  if (tier === 'A') {
    return {
      eligiblePermits: ['A_PERMIT', 'ADA'],
      permitRule: 'A Permit eligible',
      shortRule: 'A Permit · Central campus',
      hourlyRate: 4,
    }
  }
  if (tier === 'Orange') {
    return {
      eligiblePermits: ['A_PERMIT', 'ORANGE', 'DAILY_PAY', 'ADA'],
      permitRule: 'A & Orange Permit eligible',
      shortRule: 'Orange commuter lot',
      hourlyRate: 3.55,
    }
  }
  if (tier === 'Yellow') {
    return {
      eligiblePermits: ['A_PERMIT', 'ORANGE', 'YELLOW', 'DAILY_PAY', 'ADA'],
      permitRule: 'A, Orange & Yellow Permit eligible',
      shortRule: 'Yellow commuter lot',
      hourlyRate: 2.55,
    }
  }
  return {
    eligiblePermits: ['DAILY_PAY', 'ADA'],
    permitRule: 'ParkMobile Daily Pay',
    shortRule: 'Visitor / hourly zone',
    hourlyRate: 2,
  }
}

function zoneFor(osmId, used) {
  let n = 4200 + (Number(osmId) % 700)
  let zone = String(n)
  while (RESERVED_ZONES.has(zone) || used.has(zone)) {
    n += 1
    zone = String(n)
  }
  used.add(zone)
  return zone
}

export function buildCatalog(features) {
  const used = new Set(RESERVED_ZONES)
  return features.map((feature) => {
    const ring = feature.geometry.coordinates[0]
    const center = centroid(ring)
    const positions = ring.map(([lng, lat]) => [lat, lng])
    const featured = FEATURED_BY_OSM_ID[feature.properties.osmId]
    if (featured) {
      return {
        ...featured,
        lat: center.lat,
        lng: center.lng,
        positions,
        serviceFee: SERVICE_FEE,
        featured: true,
      }
    }

    const tier = TIERS[hash(feature.properties.osmId) % TIERS.length]
    const meta = tierMeta(tier)
    const levels = feature.properties.parking === 'multi-storey' ? 4 : 1
    const totalSpaces = Math.max(12, Math.min(240, Math.round((polygonAreaM2(ring) / 28) * levels)))
    const peakRatio = 0.55 + unit(feature.properties.osmId, 'peak') * 0.45
    const offRatio = peakRatio * (0.4 + unit(feature.properties.osmId, 'off') * 0.3)
    const occupiedPeak = Math.min(totalSpaces, Math.round(totalSpaces * peakRatio))
    const occupiedOffPeak = Math.min(occupiedPeak, Math.round(totalSpaces * offRatio))
    const zone = zoneFor(feature.properties.osmId, used)

    return {
      id: `osm-${feature.properties.osmId}`,
      osmId: feature.properties.osmId,
      zone,
      name: feature.properties.name || `Campus Lot ${zone}`,
      subtitle: feature.properties.parking === 'multi-storey'
        ? 'Parking garage · Cornell campus'
        : 'Surface lot · Cornell campus',
      tier,
      ...meta,
      totalSpaces,
      occupiedPeak,
      occupiedOffPeak,
      adaOpen: Math.max(1, Math.round(totalSpaces * 0.03)),
      serviceFee: SERVICE_FEE,
      lat: center.lat,
      lng: center.lng,
      positions,
      featured: false,
    }
  })
}

export function presentLots(catalog, { isPeakHours, isStaleData, destination, permitId }) {
  return catalog.map((lot) => {
    const occupied = isPeakHours ? lot.occupiedPeak : lot.occupiedOffPeak
    const available = Math.max(0, lot.totalSpaces - occupied)
    const occupancyRatio = lot.totalSpaces === 0 ? 1 : occupied / lot.totalSpaces
    let status = 'available'
    if (isStaleData) status = 'unknown'
    else if (available === 0) status = 'full'
    else if (occupancyRatio >= 0.85) status = 'nearly-full'

    return {
      ...lot,
      occupied,
      available,
      occupancyRatio,
      walkTime: walkMinutes(lot, destination),
      isEligible: lot.eligiblePermits.includes(permitId),
      status,
      updatedLabel: isStaleData ? 'Over 5 min ago' : 'Just now',
    }
  })
}

export function closestEligible(lots) {
  const sorted = [...lots].sort((a, b) => a.walkTime - b.walkTime)
  return sorted.find((lot) => lot.isEligible) || sorted[0]
}

export function recommendLot(lots, position) {
  if (!position) return null

  const radians = Math.PI / 180
  const startLat = position.lat * radians
  let nearest = null
  for (const lot of lots) {
    if (!lot.isEligible || lot.status === 'unknown' || lot.available <= 0) continue
    const lat = lot.lat * radians
    const halfLng = (lot.lng - position.lng) * radians / 2
    const haversine = Math.sin((lat - startLat) / 2) ** 2 +
      Math.cos(startLat) * Math.cos(lat) * Math.sin(halfLng) ** 2
    const distance = 12742000 * Math.asin(Math.sqrt(Math.min(1, haversine)))
    if (!nearest || distance < nearest.distance) nearest = { lot, distance }
  }
  return nearest
}

export function alternativeLots(lots, inspectedId) {
  return lots
    .filter((lot) => lot.id !== inspectedId)
    .sort((a, b) => {
      if (a.isEligible !== b.isEligible) return a.isEligible ? -1 : 1
      const aFull = a.status === 'full'
      const bFull = b.status === 'full'
      if (aFull !== bFull) return aFull ? 1 : -1
      return a.walkTime - b.walkTime
    })
}

export function lotPathStyle(lot, selected) {
  const base = { weight: selected ? 3.5 : 1.6 }
  if (lot.status === 'unknown') {
    return { ...base, color: '#64748b', fillColor: '#94a3b8', fillOpacity: 0.45, dashArray: '5 5' }
  }
  if (lot.status === 'full') {
    return { ...base, color: '#D64545', fillColor: '#E56B6F', fillOpacity: 0.58 }
  }
  if (lot.status === 'nearly-full') {
    return { ...base, color: '#D97724', fillColor: '#E89149', fillOpacity: 0.58 }
  }
  if (lot.tier === 'Yellow') {
    return { ...base, color: '#CA8A04', fillColor: '#EAB308', fillOpacity: 0.5 }
  }
  return { ...base, color: '#2F855A', fillColor: '#58C984', fillOpacity: 0.55 }
}

export function tierClass(tier) {
  if (tier === 'Orange') return 'bg-orange-500/15 text-orange-800 dark:text-orange-300'
  if (tier === 'Yellow') return 'bg-yellow-500/15 text-yellow-800 dark:text-yellow-300'
  if (tier === 'A') return 'bg-purple-500/15 text-purple-800 dark:text-purple-300'
  return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
}
