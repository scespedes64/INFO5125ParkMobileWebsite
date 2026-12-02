import { useEffect, useMemo, useRef, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import parkingRaw from './data/parking.geojson?raw'
import cornellSeal from './assets/cornell-seal.png'
import { DESTINATIONS } from './data/destinations.js'
import { PERMITS } from './data/permits.js'
import { buildCatalog, closestEligible, presentLots, recommendLot } from './lib/lots.js'
import { earlyExitCredit, extensionCost, extendSession } from './lib/format.js'
import { loadState, saveState } from './lib/storage.js'
import CampusMap from './components/CampusMap.jsx'
import CampusConditions from './components/CampusConditions.jsx'
import Directions from './components/Directions.jsx'
import ParkingSheet from './components/ParkingSheet.jsx'
import { Badge } from './components/ui/badge.jsx'
import { Button } from './components/ui/button.jsx'

const MAP_SCREENS = new Set(['home', 'lot-detail', 'alternatives', 'directions'])
const THEME_KEY = 'parkmobile-cornell-theme'

function initialTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark'
  } catch {
    return false
  }
}

function getCurrentLocation(onSuccess, onFailure) {
  if (!navigator.geolocation) {
    onFailure()
    return
  }
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    onSuccess({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, name: 'Current location' })
  }, onFailure, { timeout: 8000, maximumAge: 60000 })
}

export default function App() {
  const catalog = useMemo(() => buildCatalog(JSON.parse(parkingRaw).features), [])
  const [destinationId, setDestinationId] = useState(() => loadState()?.destinationId || 'morrill')
  const [permitId, setPermitId] = useState(() => loadState()?.permitId || 'A_PERMIT')
  const [walletCredit, setWalletCredit] = useState(() => Number(loadState()?.walletCredit) || 0)
  const [session, setSession] = useState(() => loadState()?.session || null)
  const [screen, setScreen] = useState('home')
  const [homeCollapsed, setHomeCollapsed] = useState(false)
  const [routeTarget, setRouteTarget] = useState(null)
  const [routeOrigin, setRouteOrigin] = useState(null)
  const [route, setRoute] = useState(null)
  const [inspectedId, setInspectedId] = useState('a-lot')
  const [showRecommendation, setShowRecommendation] = useState(false)
  const [bookingId, setBookingId] = useState('hoy-road')
  const [durationHours, setDurationHours] = useState(1)
  const [isPeakHours, setIsPeakHours] = useState(true)
  const [isStaleData, setIsStaleData] = useState(false)
  const [secondsRemaining, setSecondsRemaining] = useState(0)
  const [focus, setFocus] = useState(null)
  const [userPosition, setUserPosition] = useState(null)
  const [locatingForRecommendation, setLocatingForRecommendation] = useState(false)
  const [toast, setToast] = useState(null)
  const [darkMode, setDarkMode] = useState(initialTheme)
  const toastTimer = useRef(0)
  const locationRequest = useRef(0)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkMode ? '#10141e' : '#ffffff')
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light')
    } catch {
      // Keep the selected theme for the current visit.
    }
  }, [darkMode])

  const destination = DESTINATIONS.find((item) => item.id === destinationId) || DESTINATIONS[0]
  const permit = PERMITS.find((item) => item.id === permitId) || PERMITS[0]
  const origin = routeOrigin || destination

  const lots = useMemo(
    () => presentLots(catalog, { isPeakHours, isStaleData, destination, permitId: permit.id }),
    [catalog, isPeakHours, isStaleData, destination, permit.id],
  )
  const inspected = lots.find((lot) => lot.id === inspectedId) || lots.find((lot) => lot.id === 'a-lot') || lots[0]
  const booking = lots.find((lot) => lot.id === bookingId) || inspected
  const recommendation = useMemo(() => recommendLot(lots, userPosition), [lots, userPosition])
  const currentConditions = useRef({ lots, isStaleData })
  currentConditions.current = { lots, isStaleData }
  const exitStats = useMemo(() => earlyExitCredit(session, secondsRemaining), [session, secondsRemaining])

  useEffect(() => {
    saveState({ destinationId: destination.id, permitId: permit.id, walletCredit, session })
  }, [destination.id, permit.id, walletCredit, session])

  useEffect(() => {
    if (!session?.endsAtMs) {
      setSecondsRemaining(0)
      return undefined
    }
    const tick = () => setSecondsRemaining(Math.max(0, Math.round((session.endsAtMs - Date.now()) / 1000)))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [session])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      getCurrentLocation((position) => {
        if (active) setUserPosition((current) => current || position)
      }, () => {})
    })
    return () => {
      active = false
      locationRequest.current += 1
    }
  }, [])

  function showToast(message) {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3400)
  }

  function onScreen(next) {
    window.clearTimeout(toastTimer.current)
    setToast(null)
    locationRequest.current += 1
    setLocatingForRecommendation(false)
    if (next === 'home') {
      setHomeCollapsed(false)
      setShowRecommendation(false)
    }
    setScreen(next)
  }

  function handleFind() {
    setShowRecommendation(false)
    const lot = closestEligible(lots)
    setInspectedId(lot.id)
    onScreen('lot-detail')
  }

  function handleRecommend() {
    if (isStaleData) {
      showToast('Switch to live counts in Campus conditions to get a recommendation.')
      return
    }

    function showNearest(position) {
      const conditions = currentConditions.current
      const nearest = recommendLot(conditions.lots, position)
      if (!nearest) {
        showToast(conditions.isStaleData
          ? 'Switch to live counts in Campus conditions to get a recommendation.'
          : 'No eligible lots have estimated spaces. Try another permit or compare lots.')
        return
      }
      setShowRecommendation(true)
      setInspectedId(nearest.lot.id)
      onScreen('lot-detail')
    }

    const request = ++locationRequest.current
    setLocatingForRecommendation(true)
    getCurrentLocation((position) => {
      if (request !== locationRequest.current) return
      setLocatingForRecommendation(false)
      setUserPosition(position)
      showNearest(position)
    }, () => {
      if (request !== locationRequest.current) return
      setLocatingForRecommendation(false)
      showToast('Enable location access to find the nearest lot.')
    })
  }

  function handleSelectLot(lot) {
    setShowRecommendation(false)
    setInspectedId(lot.id)
    onScreen('lot-detail')
  }

  function handleChoose(lot) {
    setShowRecommendation(false)
    setBookingId(lot.id)
    setInspectedId(lot.id)
    onScreen('confirm')
    if (!lot.isEligible) showToast(`${lot.name} requires ${lot.permitRule}`)
  }

  function handlePark(lot) {
    setBookingId(lot.id)
    onScreen('confirm')
  }

  function handleDirections(lot) {
    if (showRecommendation && lot.id === recommendation?.lot.id) setRouteOrigin(userPosition)
    setRoute(null)
    setFocus(null)
    setRouteTarget({ lot, from: screen })
    onScreen('directions')
  }

  function handlePay() {
    const parkingSubtotal = Number((booking.hourlyRate * durationHours).toFixed(2))
    const purchasedSeconds = durationHours * 3600
    setSession({
      lotId: booking.id,
      zone: booking.zone,
      lotName: booking.name,
      tier: booking.tier,
      parkingSubtotal,
      hourlyRate: booking.hourlyRate,
      totalPaid: Number((parkingSubtotal + booking.serviceFee).toFixed(2)),
      durationHours,
      purchasedSeconds,
      totalSeconds: purchasedSeconds,
      endsAtMs: Date.now() + purchasedSeconds * 1000,
      plate: 'ABC1234',
    })
    onScreen('started')
  }

  function handleExtend() {
    if (!session || session.endsAtMs <= Date.now()) {
      showToast('This session has ended. Start a new parking session.')
      return
    }
    const rate = session.hourlyRate ?? catalog.find((lot) => lot.id === session.lotId)?.hourlyRate
    if (!Number.isFinite(rate)) {
      showToast('Extension price unavailable. Please try again.')
      return
    }
    setSession(extendSession(session, rate))
    onScreen('active-timer')
    showToast(`Extended by 30 minutes · $${extensionCost(rate).toFixed(2)} paid (simulated)`)
  }

  function handleAcceptCredit() {
    const { creditBack } = earlyExitCredit(session, secondsRemaining)
    setWalletCredit((value) => Number((value + creditBack).toFixed(2)))
    setSession(null)
    onScreen('home')
    showToast(`Session ended. $${creditBack.toFixed(2)} ParkMobile credit added`)
  }

  const showMap = MAP_SCREENS.has(screen)
  const showDirections = screen === 'directions' && routeTarget

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-background text-foreground shadow-xl">
      <header className="z-30 grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-border bg-card px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <div className="text-sm font-bold leading-tight tracking-tight">CornellCommute</div>
          {walletCredit > 0 && (
            <Badge variant="secondary" className="mt-0.5 px-2 py-0.5">{`$${walletCredit.toFixed(2)} credit`}</Badge>
          )}
        </div>
        <img src={cornellSeal} alt="Cornell University seal" width="30" height="30" className="size-[30px] rounded-full" />
        <div className="flex items-center justify-self-end gap-2">
          <Button variant="outline" size="icon" aria-label="Dark mode" aria-pressed={darkMode} onClick={() => setDarkMode((current) => !current)}>
            {darkMode ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </Button>
          <CampusConditions isPeakHours={isPeakHours} isStaleData={isStaleData} onPeak={setIsPeakHours} onStale={setIsStaleData} />
        </div>
      </header>

      {toast && (
        <div className="absolute inset-x-4 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.85rem)] z-[70] flex items-center gap-2.5 rounded-xl border border-primary/50 bg-muted px-4 py-2.5 text-xs text-foreground shadow-2xl" role="status">
          <span>{toast}</span>
        </div>
      )}

      <main className={`flex min-h-0 flex-1 flex-col ${screen === 'home' ? 'overflow-y-auto' : ''}`}>
        {showMap && (
          <div className={`relative isolate flex-1 overflow-hidden ${screen === 'home' ? 'min-h-24' : 'min-h-0'}`}>
            <CampusMap
              key={showDirections ? 'directions' : 'campus'}
              lots={lots}
              destination={destination}
              selectedId={showDirections ? routeTarget.lot.id : screen === 'home' ? null : inspected?.id}
              route={showDirections ? route : null}
              showDirections={Boolean(showDirections)}
              focus={focus}
              userPosition={userPosition}
              session={session}
              secondsRemaining={secondsRemaining}
              onSelectLot={handleSelectLot}
              onSearch={() => onScreen('home')}
              onCompare={() => onScreen('alternatives')}
              onLocate={(point, zoom) => setFocus({ center: [point.lat, point.lng], zoom, token: Date.now() })}
              onOpenSession={() => onScreen('active-timer')}
            />
          </div>
        )}
        <section className={showMap
          ? `relative z-10 -mt-3 flex shrink-0 flex-col rounded-t-2xl border-t border-border shadow-lg ${showDirections ? 'h-[clamp(16rem,40dvh,22rem)] overflow-hidden' : screen === 'home' ? '' : 'h-[58dvh] overflow-hidden'}`
          : 'flex min-h-0 flex-1 justify-center'}>
          {showDirections ? (
            <Directions
              lot={routeTarget.lot}
              destination={destination}
              origin={origin}
              onOrigin={(nextOrigin) => {
                if (nextOrigin) setUserPosition(nextOrigin)
                setRouteOrigin(nextOrigin)
              }}
              route={route}
              onRoute={setRoute}
              onClose={() => onScreen(routeTarget.from)}
            />
          ) : (
            <ParkingSheet
              screen={screen}
              homeCollapsed={homeCollapsed}
              onHomeCollapsed={setHomeCollapsed}
              lots={lots}
              destination={destination}
              destinations={DESTINATIONS}
              permit={permit}
              permits={PERMITS}
              inspected={inspected}
              booking={booking}
              isStaleData={isStaleData}
              durationHours={durationHours}
              session={session}
              secondsRemaining={secondsRemaining}
              earlyExit={exitStats}
              onScreen={onScreen}
              onDestination={setDestinationId}
              onPermit={setPermitId}
              onFind={handleFind}
              onRecommend={handleRecommend}
              locatingForRecommendation={locatingForRecommendation}
              recommendation={showRecommendation && recommendation?.lot.id === inspected.id ? { ...recommendation, origin: userPosition } : null}
              onPark={handlePark}
              onChoose={handleChoose}
              onDirections={handleDirections}
              routeOrigin={origin}
              onDuration={setDurationHours}
              onPay={handlePay}
              extensionRate={session?.hourlyRate ?? catalog.find((lot) => lot.id === session?.lotId)?.hourlyRate}
              onExtend={handleExtend}
              onAcceptCredit={handleAcceptCredit}
              onToast={showToast}
            />
          )}
        </section>
      </main>
    </div>
  )
}
