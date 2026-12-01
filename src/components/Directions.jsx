import { useEffect, useRef, useState } from 'react'
import { LocateFixed, X } from 'lucide-react'
import { driveTime, drivingRoute, navigationUrl } from '../lib/routing.js'
import { Button } from './ui/button.jsx'

export default function Directions({ lot, destination, origin, onOrigin, route, onRoute, onClose }) {
  const [error, setError] = useState('')
  const [locationStatus, setLocationStatus] = useState('')
  const [locating, setLocating] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const locationRequest = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    onRoute(null)
    setError('')
    Promise.resolve().then(() => drivingRoute(origin, lot, controller.signal)).then((result) => {
      if (!controller.signal.aborted) onRoute(result)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Route unavailable. Retry or open Google Maps.')
    })
    return () => controller.abort()
  }, [origin, lot, onRoute, attempt])

  useEffect(() => () => { locationRequest.current += 1 }, [])

  function useLocation() {
    if (!navigator.geolocation) {
      setLocationStatus('Location is unavailable on this device.')
      return
    }
    const request = ++locationRequest.current
    setLocating(true)
    setLocationStatus('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return
        setLocating(false)
        onOrigin({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, name: 'Current location' })
      },
      () => {
        if (request !== locationRequest.current) return
        setLocating(false)
        setLocationStatus('Could not get your location. Check your browser permissions and try again.')
      },
      { timeout: 10000, maximumAge: 30000 },
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-accent-foreground">Driving directions</p>
            <h2 className="text-xl font-bold tracking-tight">{lot.name}</h2>
            <p className="text-sm text-muted-foreground">From {origin.name}</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Close directions" onClick={onClose}><X className="size-4" /></Button>
        </div>
        <div className="mt-3" role="status">
          {route ? (
            <p className="font-semibold text-accent-foreground">
              {driveTime(route.duration)} drive · {(route.distance / 1609.344).toFixed(1)} mi
            </p>
          ) : <p className="text-sm text-muted-foreground">{error || 'Calculating driving route…'}</p>}
        </div>
        {route && <p className="text-xs text-muted-foreground">Estimated drive time without live traffic</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {origin === destination ? (
            <Button variant="outline" onClick={useLocation} disabled={locating}>
              <LocateFixed className="size-4" aria-hidden="true" />
              {locating ? 'Getting location…' : 'Use my location'}
            </Button>
          ) : <Button variant="outline" onClick={() => onOrigin(null)}>Start from {destination.name}</Button>}
          {error && <Button variant="ghost" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}
        </div>
        {locationStatus && <p className="mt-2 text-xs text-warning" role="status">{locationStatus}</p>}
      </div>
      <div className="shrink-0 border-t border-border px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button asChild className="w-full">
          <a href={navigationUrl(lot)} target="_blank" rel="noreferrer">Navigate with Google Maps</a>
        </Button>
      </div>
    </div>
  )
}
