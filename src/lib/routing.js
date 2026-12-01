const ROUTING_URL = 'https://routing.openstreetmap.de/routed-car'
let nextRequestAt = 0

async function request(service, points, params, signal) {
  const coordinates = points.map(({ lat, lng }) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(';')
  signal.throwIfAborted()
  const now = Date.now()
  const start = Math.max(now, nextRequestAt)
  nextRequestAt = start + 1000
  if (start > now) await new Promise((resolve) => setTimeout(resolve, start - now))
  signal.throwIfAborted()

  const response = await fetch(`${ROUTING_URL}/${service}/v1/driving/${coordinates}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  if (!response.ok) throw new Error('Routing request failed')
  const result = await response.json()
  if (result.code !== 'Ok') throw new Error('No driving route found')
  return result
}

export async function drivingRoute(origin, lot, signal) {
  const result = await request('route', [origin, lot], {
    geometries: 'geojson',
    overview: 'full',
    generate_hints: 'false',
  }, signal)
  const route = result.routes?.[0]
  if (!route?.geometry?.coordinates?.length) throw new Error('No driving route found')
  return {
    positions: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    duration: route.duration,
    distance: route.distance,
  }
}

export async function drivingTimes(origin, lots, signal) {
  const result = await request('table', [origin, ...lots], {
    sources: '0',
    destinations: lots.map((_, index) => index + 1).join(';'),
    annotations: 'duration',
    generate_hints: 'false',
  }, signal)
  return Object.fromEntries(lots.map((lot, index) => [lot.id, result.durations[0][index]]))
}

export function driveTime(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`
}

export function navigationUrl(lot) {
  const params = new URLSearchParams({
    api: '1',
    destination: `${lot.lat},${lot.lng}`,
    travelmode: 'driving',
    dir_action: 'navigate',
  })
  return `https://www.google.com/maps/dir/?${params}`
}
