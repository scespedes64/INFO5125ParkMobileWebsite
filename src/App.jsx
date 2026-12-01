import { useEffect, useMemo, useRef, useState } from 'react'
import { Moon, ParkingSquare, Sun } from 'lucide-react'
import parkingRaw from './data/parking.geojson?raw'
import { DESTINATIONS } from './data/destinations.js'
import { PERMITS } from './data/permits.js'
import { buildCatalog, closestEligible, presentLots } from './lib/lots.js'
import { earlyExitCredit } from './lib/format.js'
import { loadState, saveState } from './lib/storage.js'
import CampusMap from './components/CampusMap.jsx'
import ParkingSheet from './components/ParkingSheet.jsx'
import { Badge } from './components/ui/badge.jsx'
import { Button } from './components/ui/button.jsx'

const MAP_SCREENS = new Set(['home', 'lot-detail', 'alternatives'])
const THEME_KEY = 'parkmobile-cornell-theme'

function initialTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark'
  } catch {
    return false
  }
}

export default function App() {
  const catalog = useMemo(() => buildCatalog(JSON.parse(parkingRaw).features), [])
  const [destinationId, setDestinationId] = useState(() => loadState()?.destinationId || 'morrill')
  const [permitId, setPermitId] = useState(() => loadState()?.permitId || 'A_PERMIT')
  const [walletCredit, setWalletCredit] = useState(() => Number(loadState()?.walletCredit) || 0)
  const [session, setSession] = useState(() => loadState()?.session || null)
  const [screen, setScreen] = useState('home')
  const [inspectedId, setInspectedId] = useState('a-lot')
  const [bookingId, setBookingId] = useState('hoy-road')
  const [durationHours, setDurationHours] = useState(1)
  const [isPeakHours, setIsPeakHours] = useState(true)
  const [isStaleData, setIsStaleData] = useState(false)
  const [secondsRemaining, setSecondsRemaining] = useState(0)
  const [focus, setFocus] = useState(null)
  const [toast, setToast] = useState(null)
  const [darkMode, setDarkMode] = useState(initialTheme)
  const toastTimer = useRef(0)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light')
    } catch {
      // Keep the selected theme for the current visit.
    }
  }, [darkMode])

  const destination = DESTINATIONS.find((item) => item.id === destinationId) || DESTINATIONS[0]
  const permit = PERMITS.find((item) => item.id === permitId) || PERMITS[0]

  const lots = useMemo(
    () => presentLots(catalog, { isPeakHours, isStaleData, destination, permitId: permit.id }),
    [catalog, isPeakHours, isStaleData, destination, permit.id],
  )
  const inspected = lots.find((lot) => lot.id === inspectedId) || lots.find((lot) => lot.id === 'a-lot') || lots[0]
  const booking = lots.find((lot) => lot.id === bookingId) || inspected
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

  function showToast(message) {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3400)
  }

  function onScreen(next) {
    window.clearTimeout(toastTimer.current)
    setToast(null)
    setScreen(next)
  }

  function handleFind() {
    const lot = closestEligible(lots)
    setInspectedId(lot.id)
    onScreen('lot-detail')
  }

  function handleSelectLot(lot) {
    setInspectedId(lot.id)
    onScreen('lot-detail')
  }

  function handleChoose(lot) {
    setBookingId(lot.id)
    setInspectedId(lot.id)
    onScreen('confirm')
    if (!lot.isEligible) showToast(`${lot.name} requires ${lot.permitRule}`)
  }

  function handlePark(lot) {
    setBookingId(lot.id)
    onScreen('confirm')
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
    setSession((current) => {
      if (!current) return current
      return {
        ...current,
        endsAtMs: current.endsAtMs + 30 * 60 * 1000,
        totalSeconds: current.totalSeconds + 30 * 60,
      }
    })
    showToast('Extended session by 30 minutes')
  }

  function handleAcceptCredit() {
    const { creditBack } = earlyExitCredit(session, secondsRemaining)
    setWalletCredit((value) => Number((value + creditBack).toFixed(2)))
    setSession(null)
    onScreen('home')
    showToast(`Session ended. $${creditBack.toFixed(2)} ParkMobile credit added`)
  }

  const showMap = MAP_SCREENS.has(screen)

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="z-30 flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ParkingSquare className="size-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-base font-bold leading-tight tracking-tight">ParkMobile</div>
            <div className="text-xs leading-tight text-muted-foreground">Cornell Commute</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {walletCredit > 0 && (
            <Badge variant="secondary">{`$${walletCredit.toFixed(2)} credit`}</Badge>
          )}
          <Button variant="outline" size="icon" aria-label="Dark mode" aria-pressed={darkMode} onClick={() => setDarkMode((current) => !current)}>
            {darkMode ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </Button>
        </div>
      </header>

      {toast && (
        <div className="fixed top-[4.6rem] right-4 left-4 z-[70] mx-auto flex max-w-md items-center gap-2.5 rounded-xl border border-primary/50 bg-muted px-4 py-2.5 text-xs text-foreground shadow-2xl" role="status">
          <span>{toast}</span>
        </div>
      )}

      <main className={`min-h-0 flex-1 ${showMap ? 'flex flex-col lg:flex-row-reverse lg:gap-4 lg:p-4' : 'flex lg:p-6'}`}>
        {showMap && (
          <div className="relative isolate min-h-0 flex-1 overflow-hidden lg:rounded-2xl lg:border lg:border-border">
            <CampusMap
              lots={lots}
              destination={destination}
              selectedId={screen === 'home' ? null : inspected?.id}
              focus={focus}
              session={session}
              secondsRemaining={secondsRemaining}
              onSelectLot={handleSelectLot}
              onSearch={() => onScreen('home')}
              onCompare={() => onScreen('alternatives')}
              onLocate={() => setFocus({ center: [destination.lat, destination.lng], zoom: 17, token: Date.now() })}
              onOpenSession={() => onScreen('active-timer')}
            />
          </div>
        )}
        <section className={showMap
          ? 'relative z-10 -mt-3 flex h-[58dvh] shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-border shadow-lg lg:mt-0 lg:h-auto lg:w-[clamp(23rem,32vw,31rem)] lg:rounded-2xl lg:border lg:shadow-sm'
          : 'flex min-h-0 flex-1 justify-center'}>
          <ParkingSheet
            screen={screen}
            lots={lots}
            destination={destination}
            destinations={DESTINATIONS}
            permit={permit}
            permits={PERMITS}
            inspected={inspected}
            booking={booking}
            walletCredit={walletCredit}
            isPeakHours={isPeakHours}
            isStaleData={isStaleData}
            durationHours={durationHours}
            session={session}
            secondsRemaining={secondsRemaining}
            earlyExit={exitStats}
            onScreen={onScreen}
            onDestination={setDestinationId}
            onPermit={setPermitId}
            onPeak={setIsPeakHours}
            onStale={setIsStaleData}
            onFind={handleFind}
            onPark={handlePark}
            onChoose={handleChoose}
            onDuration={setDurationHours}
            onPay={handlePay}
            onExtend={handleExtend}
            onAcceptCredit={handleAcceptCredit}
            onToast={showToast}
          />
        </section>
      </main>
    </div>
  )
}
