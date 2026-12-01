import { useEffect, useMemo, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import parkingRaw from './data/parking.geojson?raw'
import { DESTINATIONS } from './data/destinations.js'
import { PERMITS } from './data/permits.js'
import { buildCatalog, closestEligible, presentLots } from './lib/lots.js'
import { earlyExitCredit } from './lib/format.js'
import { loadState, saveState } from './lib/storage.js'
import CampusMap from './components/CampusMap.jsx'
import ParkingSheet from './components/ParkingSheet.jsx'

const MAP_SCREENS = new Set(['home', 'lot-detail', 'alternatives'])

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
  const toastTimer = useRef(0)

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
    <div className="flex h-dvh flex-col bg-[#070908] text-gray-100">
      <header className="z-30 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0D100E]/95 px-4 py-2.5 pt-[max(0.6rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6CE094] text-base font-black text-[#0A140D]">P</div>
          <div>
            <div className="text-sm font-bold leading-tight text-white">ParkMobile</div>
            <div className="text-[11px] leading-tight text-gray-400">Cornell Commute</div>
          </div>
        </div>
        {walletCredit > 0 && (
          <span className="rounded-full bg-[#6CE094]/15 px-2.5 py-1 text-[11px] font-semibold text-[#6CE094]">
            {`$${walletCredit.toFixed(2)} credit`}
          </span>
        )}
      </header>

      {toast && (
        <div className="fixed top-[4.6rem] right-4 left-4 z-[70] mx-auto flex max-w-md items-center gap-2.5 rounded-xl border border-[#6CE094]/50 bg-[#171A18] px-4 py-2.5 text-xs text-white shadow-2xl" role="status">
          <Sparkles className="h-4 w-4 shrink-0 text-[#6CE094]" />
          <span>{toast}</span>
        </div>
      )}

      <main className={`min-h-0 flex-1 ${showMap ? 'flex flex-col lg:flex-row' : 'flex'}`}>
        {showMap && (
          <div className="relative min-h-0 flex-1 lg:min-h-0">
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
          ? 'flex h-[58dvh] shrink-0 flex-col overflow-hidden rounded-t-[26px] border-t border-white/10 shadow-[0_-12px_30px_rgba(0,0,0,0.45)] lg:h-auto lg:w-[420px] lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-none'
          : 'min-h-0 flex-1'}>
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
