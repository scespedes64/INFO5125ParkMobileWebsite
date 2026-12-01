import { Button } from './ui/button.jsx'
import { useEffect, useRef } from 'react'
import { Circle, CircleMarker, MapContainer, Polygon, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { ChevronRight, LocateFixed, Menu, Navigation, Search } from 'lucide-react'
import { lotPathStyle } from '../lib/lots.js'
import { formatClock, formatCountdown } from '../lib/format.js'

const CAMPUS_BOUNDS = [[42.435, -76.505], [42.462, -76.455]]
const LOCATION_ZOOM = 16

function onCampus(point) {
  const [[south, west], [north, east]] = CAMPUS_BOUNDS
  return point && point.lat >= south && point.lat <= north && point.lng >= west && point.lng <= east
}

function MapController({ lots, focus, selectedId, route, initialLocation }) {
  const map = useMap()
  const fitted = useRef(false)
  const skipPan = useRef(true)
  const initialCameraDone = useRef(false)

  useEffect(() => {
    if (route) map.fitBounds(route.positions, { padding: [32, 42], maxZoom: 17 })
  }, [route, map])

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ debounceMoveend: true }))
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])

  useEffect(() => {
    if (fitted.current || lots.length === 0) return
    map.fitBounds(lots.flatMap((lot) => lot.positions), { padding: [32, 32], animate: false })
    fitted.current = true
  }, [lots, map])

  useEffect(() => {
    if (initialCameraDone.current) return
    if (focus || selectedId) {
      initialCameraDone.current = true
      return
    }
    if (initialLocation) {
      initialCameraDone.current = true
      map.setView([initialLocation.lat, initialLocation.lng], LOCATION_ZOOM, { animate: false })
    }
  }, [initialLocation, focus, map, selectedId])

  useEffect(() => {
    function cancelInitialCentering() { initialCameraDone.current = true }
    map.on('dragstart zoomstart', cancelInitialCentering)
    return () => { map.off('dragstart zoomstart', cancelInitialCentering) }
  }, [map])

  useEffect(() => {
    if (!focus) return
    map.flyTo(focus.center, focus.zoom, { duration: 0.55 })
  }, [focus, map])

  const lotsRef = useRef(lots)
  lotsRef.current = lots

  useEffect(() => {
    if (skipPan.current) {
      skipPan.current = false
      return
    }
    const lot = lotsRef.current.find((item) => item.id === selectedId)
    if (!lot) return
    map.panTo([lot.lat, lot.lng], { animate: true })
  }, [selectedId, map])

  return null
}

function Legend() {
  const items = [
    ['#D64545', 'Full'],
    ['#D97724', 'Nearly full'],
    ['#EAB308', 'Yellow'],
    ['#58C984', 'Open'],
    ['#94a3b8', 'Unknown'],
  ]
  return (
    <div className="pointer-events-none absolute bottom-7 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-x-2.5 gap-y-1 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 text-xs text-foreground shadow-md">
      {items.map(([color, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  )
}

export default function CampusMap({
  lots,
  destination,
  selectedId,
  route,
  showDirections,
  focus,
  userPosition,
  session,
  secondsRemaining,
  onSelectLot,
  onSearch,
  onCompare,
  onLocate,
  onOpenSession,
}) {
  const position = showDirections || onCampus(userPosition) ? userPosition : null
  const locationCenter = position || destination
  const LocateIcon = position ? LocateFixed : Navigation
  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={[42.4472, -76.482]}
        zoom={15}
        minZoom={showDirections ? 2 : 14}
        maxZoom={18}
        zoomControl={false}
        maxBounds={showDirections ? undefined : CAMPUS_BOUNDS}
        maxBoundsViscosity={0.6}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapController lots={lots} focus={focus} selectedId={selectedId} route={route} initialLocation={showDirections ? null : position} />
        {destination && (
          <CircleMarker
            center={[destination.lat, destination.lng]}
            radius={7}
            pathOptions={{ color: 'var(--card)', weight: 3, fillColor: 'var(--destination-marker)', fillOpacity: 1 }}
          >
            <Tooltip direction="top" offset={[0, -8]} opacity={1} className="lot-tooltip">
              {destination.name}
            </Tooltip>
          </CircleMarker>
        )}
        {lots.map((lot) => (
          <Polygon
            key={`${lot.id}-${lot.status}`}
            positions={lot.positions}
            pathOptions={{ ...lotPathStyle(lot, lot.id === selectedId), className: `lot-${lot.id}` }}
            eventHandlers={{ click: () => onSelectLot(lot) }}
          >
            {(lot.featured || lot.id === selectedId) && (
              <Tooltip permanent direction={lot.labelDirection || 'top'} offset={[0, lot.labelDirection === 'bottom' ? 8 : -2]} className="lot-tooltip" opacity={1}>
                {lot.mapLabel || lot.name}
              </Tooltip>
            )}
          </Polygon>
        ))}
        {route && (
          <>
            <Polyline positions={route.positions} interactive={false} pathOptions={{ color: 'var(--card)', weight: 9, opacity: 0.95 }} />
            <Polyline positions={route.positions} interactive={false} pathOptions={{ className: 'driving-route', color: 'var(--primary)', weight: 5, opacity: 1 }} />
            <CircleMarker center={route.positions[0]} radius={5} pathOptions={{ color: 'var(--card)', fillColor: 'var(--primary)', fillOpacity: 1 }} />
          </>
        )}
        {position && (
          <>
            {position.accuracy > 15 && position.accuracy <= 1000 && (
              <Circle center={[position.lat, position.lng]} radius={position.accuracy} interactive={false} pathOptions={{ color: '#2f83ff', weight: 1, opacity: 0.6, fillOpacity: 0.12 }} />
            )}
            <CircleMarker
              center={[position.lat, position.lng]}
              radius={9}
              interactive={false}
              pathOptions={{ className: 'user-location-dot', color: '#ffffff', weight: 3, fillColor: '#1262dc', fillOpacity: 1 }}
            />
          </>
        )}
      </MapContainer>

      <div className="pointer-events-none absolute inset-0 z-[500]">
        <div className="absolute top-4 right-4 left-4 flex flex-col gap-2">
          <div className="flex items-start justify-between">
            <Button variant="ghost" size="bare"
              onClick={onSearch}
              aria-label="Search destination"
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card/95 text-foreground shadow-md"
            >
              <Search className="h-4 w-4" />
            </Button>
            <div className="pointer-events-auto flex flex-col gap-1.5">
              <Button variant="ghost" size="bare"
                onClick={onCompare}
                aria-label="Compare lots"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card/95 text-foreground shadow-md"
              >
                <Menu className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="bare"
                onClick={() => onLocate(locationCenter, position ? LOCATION_ZOOM : 17)}
                aria-label={position ? 'Center on my location' : 'Center on destination'}
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card/95 text-foreground shadow-md"
              >
                <LocateIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
          {session && (
            <Button variant="ghost" size="bare"
              onClick={onOpenSession}
              className="pointer-events-auto flex min-h-11 w-fit max-w-full items-center gap-2 rounded-2xl border border-border bg-card/95 px-3.5 py-2 text-left text-foreground shadow-md"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-primary">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              </span>
              <span>
                <span className="block text-xs font-bold leading-tight">{formatCountdown(secondsRemaining)} remaining</span>
                <span className="block text-xs leading-tight text-muted-foreground">Zone {session.zone} · Ends {formatClock(session.endsAtMs)}</span>
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          )}
        </div>
        {showDirections ? (
          <div className="pointer-events-auto absolute bottom-7 left-3 rounded-md border border-border bg-card px-2 py-1 text-xs text-muted-foreground">
            <a href="https://map.project-osrm.org/about.html" target="_blank" rel="noreferrer">Routing by OSRM</a>
            {' · '}
            <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Fix the map</a>
          </div>
        ) : <Legend />}
      </div>
    </div>
  )
}
