import { Badge } from './ui/badge.jsx'
import { Card } from './ui/card.jsx'
import { Button } from './ui/button.jsx'
import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowUpRight, Check, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Info, X } from 'lucide-react'
import { alternativeLots, tierClass } from '../lib/lots.js'
import { extensionCost, formatClock, formatCountdown, money } from '../lib/format.js'
import { driveTime, drivingTimes } from '../lib/routing.js'
import { VEHICLE } from '../data/vehicle.js'
import ZonePill from './ZonePill.jsx'

function SheetHandle({ collapsed, onCollapsed }) {
  const startY = useRef(null)
  const Chevron = collapsed ? ChevronUp : ChevronDown

  return (
    <Button
      variant="ghost"
      size="bare"
      data-sheet-handle
      className={`min-h-11 w-full rounded-t-2xl rounded-b-none text-muted-foreground ${collapsed ? 'pb-[env(safe-area-inset-bottom)]' : ''}`}
      aria-controls="home-parking-controls"
      aria-expanded={!collapsed}
      aria-label={collapsed ? 'Show parking controls' : 'Collapse parking controls'}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        startY.current = event.clientY
        if (event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerCancel={() => { startY.current = null }}
      onPointerUp={(event) => {
        if (!event.isPrimary || startY.current === null) return
        const distance = event.clientY - startY.current
        startY.current = null
        const next = Math.abs(distance) < 28 ? !collapsed : distance > 0
        // Keep the handle in place until the browser dispatches the pointer click.
        requestAnimationFrame(() => onCollapsed(next))
      }}
      onClick={(event) => {
        if (event.detail === 0) onCollapsed(!collapsed)
      }}
    >
      {collapsed && <span className="pointer-events-none">Parking controls</span>}
      <Chevron className="pointer-events-none size-4" aria-hidden="true" />
    </Button>
  )
}

function SheetFrame({ children, footer, onClose, onCollapsed, collapsed = false }) {
  return (
    <div className="flex h-full min-h-0 flex-col rounded-t-2xl bg-card text-foreground">
      {onCollapsed ? (
        <SheetHandle collapsed={collapsed} onCollapsed={onCollapsed} />
      ) : (
        <div className="flex shrink-0 justify-center pt-2">
          <div className="h-1 w-9 rounded-full bg-border" />
        </div>
      )}
      {onClose && (
        <div className="flex shrink-0 items-center justify-end px-4 pt-2">
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      )}
      <div
        id={onCollapsed ? 'home-parking-controls' : undefined}
        hidden={collapsed}
        className={onCollapsed ? 'px-5 pb-2' : 'min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3'}
      >
        {children}
      </div>
      {footer && !collapsed && (
        <div className={`shrink-0 border-t border-border px-5 pt-3 ${onCollapsed ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'pb-[max(1rem,env(safe-area-inset-bottom))]'}`}>{footer}</div>
      )}
    </div>
  )
}

function IconButton({ children, onClick, label }) {
  return (
    <Button
      variant="ghost"
      size="bare"
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-muted"
    >
      {children}
    </Button>
  )
}

function ChoiceList({ label, value, detail, open, onToggle, children }) {
  return (
    <div className="relative mb-2">
      <div className="mb-1 text-sm font-medium text-foreground">{label}</div>
      <Button
        variant="outline"
        size="bare"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-1.5 text-left shadow-xs"
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">{value}</span>
          <span className="block truncate text-xs text-muted-foreground">{detail}</span>
        </span>
        <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition ${open ? 'rotate-90' : ''}`} />
      </Button>
      {open && (
        <div className="absolute inset-x-0 bottom-full z-20 mb-1.5 max-h-[min(14rem,40dvh)] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card shadow-xl">
          {children}
        </div>
      )}
    </div>
  )
}

function HomeScreen({
  collapsed,
  onCollapsed,
  destination,
  destinations,
  permit,
  permits,
  onDestination,
  onPermit,
  onFind,
  onRecommend,
  locatingForRecommendation,
}) {
  const [picker, setPicker] = useState(null)
  return (
    <SheetFrame
      collapsed={collapsed}
      onCollapsed={(next) => {
        if (next) setPicker(null)
        onCollapsed(next)
      }}
      footer={(
        <Button onClick={onFind} className="min-h-12 w-full rounded-xl">
          Find parking
        </Button>
      )}
    >
      <h2 className="mb-3 text-2xl font-bold tracking-tight">Find campus parking</h2>
      <ChoiceList
        label="Where are you headed?"
        value={destination.name}
        detail={destination.area}
        open={picker === 'destination'}
        onToggle={() => setPicker(picker === 'destination' ? null : 'destination')}
      >
        {destinations.map((item) => (
          <Button variant="ghost" size="bare"
            key={item.id}
            onClick={() => {
              onDestination(item.id)
              setPicker(null)
            }}
            className={`flex min-h-11 w-full items-center justify-between px-3.5 text-left text-xs ${item.id === destination.id ? 'font-semibold text-accent-foreground' : 'text-foreground'}`}
          >
            <span>{item.name}</span>
            <span className="text-xs text-muted-foreground">{item.area}</span>
          </Button>
        ))}
      </ChoiceList>
      <ChoiceList
        label="Parking permit"
        value={permit.label}
        detail={permit.desc}
        open={picker === 'permit'}
        onToggle={() => setPicker(picker === 'permit' ? null : 'permit')}
      >
        {permits.map((item) => (
          <Button variant="ghost" size="bare"
            key={item.id}
            onClick={() => {
              onPermit(item.id)
              setPicker(null)
            }}
            className={`flex min-h-11 w-full items-center justify-between gap-3 px-3.5 text-left text-xs ${item.id === permit.id ? 'font-semibold text-accent-foreground' : 'text-foreground'}`}
          >
            <span>{item.label}</span>
            <span className="text-right text-xs text-muted-foreground">{item.desc}</span>
          </Button>
        ))}
      </ChoiceList>
      <Button variant="outline" className="mt-1 w-full border-primary/40 text-accent-foreground" onClick={onRecommend} disabled={locatingForRecommendation}>
        {locatingForRecommendation ? 'Getting your location…' : 'Recommend a lot'}
      </Button>
    </SheetFrame>
  )
}

function Recommendation({ lot, distance, origin, destination }) {
  const [drive, setDrive] = useState(null)
  const distanceLabel = distance < 160
    ? `${Math.round(distance * 3.28084)} ft`
    : `${(distance / 1609.344).toFixed(distance < 16094 ? 1 : 0)} mi`

  useEffect(() => {
    const controller = new AbortController()
    setDrive(null)
    Promise.resolve().then(() => drivingTimes(origin, [lot], controller.signal))
      .then((result) => {
        if (!controller.signal.aborted) {
          const seconds = result[lot.id]
          setDrive(Number.isFinite(seconds) ? `${driveTime(seconds)} drive` : 'Drive time unavailable')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setDrive('Drive time unavailable')
      })
    return () => controller.abort()
  }, [lot, origin])

  return (
    <Card className="mb-3 space-y-1.5 border-primary/30 bg-accent p-3">
      <Badge>Recommended</Badge>
      <p className="text-sm font-semibold">{lot.available} estimated open · {distanceLabel} away</p>
      <p className="text-xs text-muted-foreground">{lot.walkTime} min walk to {destination.name}</p>
      <p className="text-xs text-muted-foreground" role="status">
        {drive || 'Estimating drive time…'} · From {origin.name}
      </p>
      <p className="text-xs leading-relaxed text-accent-foreground">Closest lot in a straight line from you with estimated space and a match for your permit.</p>
    </Card>
  )
}

function LotDetail({ lot, destination, isStaleData, recommendation, onClose, onPark, onAlternatives, onDirections }) {
  const blocked = lot.status === 'full' || lot.status === 'unknown'
  return (
    <SheetFrame
      onClose={onClose}
      footer={blocked ? (
        <Button onClick={onAlternatives} className="min-h-12 w-full rounded-xl">
          See nearby alternatives
        </Button>
      ) : (
        <div className="space-y-2">
          <Button onClick={() => onPark(lot)} className="min-h-12 w-full rounded-xl">
            Park here · Zone {lot.zone}
          </Button>
          <Button variant="ghost" size="bare" onClick={onAlternatives} className="min-h-11 w-full text-sm text-muted-foreground">
            Compare nearby alternatives
          </Button>
        </div>
      )}
    >
      <div className="mb-3">
        <Badge variant="secondary" className="mb-2">Zone {lot.zone}</Badge>
        <h2 className="text-2xl font-bold tracking-tight">{lot.name}</h2>
        <p className="text-xs text-muted-foreground">{lot.subtitle}</p>
      </div>
      {recommendation && <Recommendation lot={lot} distance={recommendation.distance} origin={recommendation.origin} destination={destination} />}
      {lot.status === 'unknown' ? (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-warning/35 bg-warning/10 p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-warning">Availability unknown</div>
            <div className="text-xs text-muted-foreground">Last reading over 5 min ago. Occupancy hidden.</div>
          </div>
        </div>
      ) : lot.status === 'full' ? (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-danger/35 bg-danger/10 p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger text-sm font-bold text-white dark:text-black">!</div>
          <div>
            <div className="text-sm font-bold">Full</div>
            <div className="text-xs text-muted-foreground">No spaces are currently estimated.</div>
          </div>
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-primary/35 bg-accent p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold">Est. {lot.available} spaces open</div>
            <div className="text-xs text-muted-foreground">
              {lot.occupied}/{lot.totalSpaces} occupied · ADA: {lot.adaOpen} open
            </div>
          </div>
        </div>
      )}
      <div className="divide-y divide-border text-xs">
        <Row label="Permit" value={lot.permitRule} warn={!lot.isEligible} />
        <Row label={`Walk to ${destination.name}`} value={`${lot.walkTime} min walk`} />
        <Row label="Updated" value={lot.updatedLabel} />
        <Row label="Rate" value={`${money(lot.hourlyRate)}/hr`} />
      </div>
      <Button variant="outline" className="mt-3 w-full" onClick={() => onDirections(lot)}>Driving directions</Button>
      {isStaleData && (
        <p className="mt-3 text-xs text-muted-foreground">Permit rules stay verified when the occupancy feed is stale.</p>
      )}
    </SheetFrame>
  )
}

function Row({ label, value, warn = false }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={`text-right font-semibold ${warn ? 'text-warning' : 'text-foreground'}`}>{value}</span>
    </div>
  )
}

function Alternatives({ lots, inspected, isStaleData, onClose, onChoose, onDirections, routeOrigin }) {
  const options = alternativeLots(lots, inspected.id)
  const [times, setTimes] = useState(null)
  const [timeStatus, setTimeStatus] = useState('idle')
  const timeRequest = useRef(null)

  useEffect(() => () => timeRequest.current?.abort(), [])

  async function compareTimes() {
    const controller = new AbortController()
    timeRequest.current?.abort()
    timeRequest.current = controller
    setTimeStatus('loading')
    try {
      const result = await drivingTimes(routeOrigin, options, controller.signal)
      if (controller.signal.aborted) return
      setTimes(result)
      setTimeStatus('ready')
    } catch {
      if (!controller.signal.aborted) setTimeStatus('error')
    }
  }

  return (
    <SheetFrame onClose={onClose}>
      <div className="text-xs font-bold tracking-wider text-accent-foreground">NEARBY OPTIONS</div>
      <h2 className="text-2xl font-bold tracking-tight">Nearby alternatives</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Compared with {inspected.name} · {inspected.walkTime} min walk
      </p>
      <div className="mb-3">
        {timeStatus !== 'ready' && (
          <Button variant="outline" onClick={compareTimes} disabled={timeStatus === 'loading'}>
            {timeStatus === 'loading' ? 'Calculating drive times…' : 'Compare drive times'}
          </Button>
        )}
        <p className="mt-1 text-xs text-muted-foreground" role="status">
          {timeStatus === 'error' ? 'Drive times unavailable. Try again.' : `Driving from ${routeOrigin.name}`}
        </p>
        {times && (
          <p className="mt-1 text-xs text-muted-foreground">
            Estimates without live traffic · <a className="underline" href="https://map.project-osrm.org/about.html" target="_blank" rel="noreferrer">OSRM</a>
          </p>
        )}
      </div>
      <div className="space-y-2.5">
        {options.map((lot, index) => {
          const recommended = index === 0 && !isStaleData && lot.status !== 'full' && lot.isEligible
          return (
            <div key={lot.id} className="overflow-hidden rounded-2xl border border-border">
              <Button variant="ghost" size="bare"
                onClick={() => onChoose(lot)}
                className={`h-auto w-full items-stretch justify-start rounded-none p-4 text-left [&>div]:w-full ${recommended ? 'bg-accent' : 'bg-muted'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {recommended && (
                      <Badge className="mb-2">
                        Recommended
                      </Badge>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold">{lot.name}</span>
                      <Badge variant="outline" className={tierClass(lot.tier)}>{lot.tier}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">Zone {lot.zone} · {lot.walkTime} min walk</div>
                    <div className="truncate text-xs text-muted-foreground">{lot.shortRule}</div>
                    {!lot.isEligible && <div className="text-xs text-warning">Not eligible for your permit</div>}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className={`text-sm font-extrabold tabular-nums ${countColor(lot)}`}>
                      {lot.status === 'unknown' ? 'Unknown' : `${lot.occupied}/${lot.totalSpaces}`}
                    </div>
                    <div className="text-xs text-muted-foreground">{lot.status === 'unknown' ? 'Stale >5m' : `${lot.available} open`}</div>
                  </div>
                </div>
              </Button>
              <div className="flex min-h-11 items-center justify-between gap-2 border-t border-border px-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  {times ? times[lot.id] == null ? 'Drive time unavailable' : `${driveTime(times[lot.id])} drive` : ''}
                </span>
                <Button variant="ghost" aria-label={`Directions to ${lot.name}`} onClick={() => onDirections(lot)}>Directions</Button>
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-xs leading-snug text-muted-foreground">
        Availability is simulated and does not reserve a space. Posted signs govern. Lot outlines © OpenStreetMap contributors.
      </p>
    </SheetFrame>
  )
}

function countColor(lot) {
  if (lot.status === 'unknown') return 'text-warning'
  if (lot.status === 'nearly-full') return 'text-warning'
  if (lot.status === 'full') return 'text-danger'
  if (lot.tier === 'Yellow') return 'text-warning'
  return 'text-success'
}

function FullScreen({ children, footer }) {
  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-lg flex-col bg-card text-foreground">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5">{children}</div>
      <div className="shrink-0 border-t border-border px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
    </div>
  )
}

function ScreenHeader({ onClose, zone, onInfo, infoLabel }) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <IconButton label="Close" onClick={onClose}><X className="h-5 w-5" /></IconButton>
      <ZonePill zone={zone} />
      <IconButton label={infoLabel} onClick={onInfo}><Info className="h-3.5 w-3.5" /></IconButton>
    </div>
  )
}

function ConfirmScreen({ lot, durationHours, onDuration, onClose, onPay, onInfo }) {
  const parkingSubtotal = Number((lot.hourlyRate * durationHours).toFixed(2))
  const total = Number((parkingSubtotal + lot.serviceFee).toFixed(2))
  const ends = formatClock(Date.now() + durationHours * 3600 * 1000)
  return (
    <FullScreen
      footer={(
        <>
          <Button onClick={onPay} className="min-h-12 w-full rounded-xl shadow-lg shadow-primary/15">
            Pay {money(total)}
          </Button>
          <div className="mt-2 text-center text-xs text-muted-foreground">Simulated payment · Apple Pay</div>
        </>
      )}
    >
      <ScreenHeader onClose={onClose} zone={lot.zone} onInfo={onInfo} infoLabel="Permit rules" />
      <div className="mb-1 text-xs font-bold tracking-wider text-accent-foreground">
        ZONE {lot.zone} · {lot.tier.toUpperCase()} LOT
      </div>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Confirm parking</h1>
      <p className="mb-5 text-xs text-muted-foreground">{lot.name}</p>
      <Card className="mb-3.5 space-y-3.5 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Vehicle</span>
          <span className="font-semibold">{VEHICLE.label}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Duration</span>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((hours) => (
              <Button variant="ghost" size="bare"
                key={hours}
                onClick={() => onDuration(hours)}
                aria-pressed={durationHours === hours}
                className={`min-h-11 min-w-11 rounded-lg px-2.5 text-sm font-semibold ${durationHours === hours ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-muted text-foreground'}`}
              >
                {hours} hr
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-1 text-sm">
          <span className="text-muted-foreground">Ends</span>
          <span className="font-semibold">{ends}</span>
        </div>
      </Card>
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Payment</span>
          <span className="font-semibold">Apple Pay</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Parking</span>
          <span>{money(parkingSubtotal)}</span>
        </div>
        <div className="flex items-center justify-between border-b border-border pb-3 text-sm">
          <span className="text-muted-foreground">Service fee</span>
          <span>{money(lot.serviceFee)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-base text-foreground">Total</span>
          <span className="text-lg font-bold">{money(total)}</span>
        </div>
      </Card>
    </FullScreen>
  )
}

function StartedScreen({ session, onView, onMap }) {
  return (
    <FullScreen
      footer={(
        <div className="space-y-2">
          <Button onClick={onView} className="min-h-12 w-full rounded-xl">
            View active parking
          </Button>
          <Button variant="ghost" size="bare" onClick={onMap} className="min-h-11 w-full text-sm text-muted-foreground">
            Back to campus map
          </Button>
        </div>
      )}
    >
      <div className="flex h-full flex-col items-center justify-center py-8 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-primary/30 bg-accent">
          <Check className="h-8 w-8 text-accent-foreground" />
        </div>
        <h1 className="mb-2 text-2xl font-bold tracking-tight">Parking started</h1>
        <p className="mb-7 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
          You&apos;re parked in zone {session.zone} until {formatClock(session.endsAtMs)}.
        </p>
        <Card className="mb-4 flex w-full items-center justify-between p-4">
          <div className="text-left">
            <div className="text-xs font-medium text-foreground">Amount paid</div>
            <div className="mt-0.5 text-xs text-muted-foreground">Apple Pay · {VEHICLE.plate}</div>
          </div>
          <div className="text-2xl font-bold text-accent-foreground">{money(session.totalPaid)}</div>
        </Card>
        <div className="w-full space-y-3 px-1 text-xs">
          <div className="flex items-center justify-between border-b border-border py-2">
            <span className="text-muted-foreground">Zone</span>
            <span className="font-semibold">{session.zone}</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground">Time purchased</span>
            <span className="font-semibold">{session.durationHours} {session.durationHours === 1 ? 'hour' : 'hours'}</span>
          </div>
        </div>
      </div>
    </FullScreen>
  )
}

function ExtendScreen({ session, hourlyRate, secondsRemaining, onClose, onConfirm }) {
  const canExtend = secondsRemaining > 0 && Number.isFinite(hourlyRate)
  const cost = extensionCost(hourlyRate)
  return (
    <FullScreen footer={(
      <div className="space-y-2">
        <Button onClick={onConfirm} disabled={!canExtend} className="min-h-12 w-full rounded-xl">
          {canExtend ? `Pay ${money(cost)} and extend` : 'Extension unavailable'}
        </Button>
        <p className="text-center text-xs text-muted-foreground">Simulated payment · Apple Pay</p>
        <Button variant="ghost" onClick={onClose} className="min-h-11 w-full">Cancel</Button>
      </div>
    )}>
      <div className="mb-4 flex justify-end"><IconButton label="Cancel extension" onClick={onClose}><X className="size-5" /></IconButton></div>
      <h1 className="mb-2 text-2xl font-bold">Extend parking</h1>
      <p className="mb-5 text-sm text-muted-foreground">{session.lotName} · Zone {session.zone}</p>
      <Card className="space-y-2 p-4">
        <Row label="Additional time" value="30 minutes" />
        <Row label="Hourly rate" value={Number.isFinite(hourlyRate) ? `${money(hourlyRate)}/hr` : 'Unavailable'} />
        <Row label="Additional charge" value={canExtend ? money(cost) : 'Unavailable'} />
        <Row label="Additional service fee" value="$0.00" />
        <Row label="New end time" value={formatClock(session.endsAtMs + 30 * 60 * 1000)} />
        <Row label="Total paid after extension" value={canExtend ? money(session.totalPaid + cost) : 'Unavailable'} />
      </Card>
      {!canExtend && <p role="status" className="mt-3 text-sm text-warning">{secondsRemaining <= 0 ? 'This session has ended. Start a new parking session.' : 'Extension price unavailable. Please try again.'}</p>}
    </FullScreen>
  )
}

function TimerScreen({ session, secondsRemaining, onClose, onExtend, onLeave, onInfo }) {
  const progress = session.totalSeconds > 0 ? Math.min(1, Math.max(0, secondsRemaining / session.totalSeconds)) : 0
  const radius = 82
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - progress)
  return (
    <FullScreen
      footer={(
        <Button onClick={onLeave} className="min-h-12 w-full justify-between rounded-xl text-left">
          <span className="flex items-center gap-2.5">
            <ArrowUpRight className="h-4 w-4 shrink-0" />
            <span>
              <span className="block text-sm font-bold leading-tight">Leaving early?</span>
              <span className="block text-xs font-medium leading-tight opacity-85">End your session and get credit back</span>
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </Button>
      )}
    >
      <ScreenHeader onClose={onClose} zone={session.zone} onInfo={onInfo} infoLabel="Session details" />
      <div className="flex flex-col items-center">
        <div className="relative flex h-48 w-48 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 190 190" aria-hidden="true">
            <circle cx="95" cy="95" r={radius} stroke="var(--border)" strokeWidth="8" fill="none" />
            <circle
              cx="95"
              cy="95"
              r={radius}
              stroke="var(--primary)"
              strokeWidth="8"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold tracking-tight tabular-nums">{formatCountdown(secondsRemaining)}</span>
            <span className="mt-1 text-xs text-muted-foreground">Ends {formatClock(session.endsAtMs)}</span>
          </div>
        </div>
        <Button variant="ghost" size="bare"
          onClick={onExtend}
          className="mt-5 min-h-11 w-full rounded-xl border border-primary/60 text-sm font-semibold text-accent-foreground"
        >
          Extend parking (+30 min)
        </Button>
        <Card className="mt-3 flex w-full items-center gap-3 p-3.5">
          <div className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-extrabold tracking-wider text-accent-foreground">{VEHICLE.plate}</div>
          <div className="text-left">
            <div className="text-xs font-semibold">{VEHICLE.region} · {VEHICLE.name}</div>
            <div className="text-xs text-muted-foreground">Parked in zone {session.zone} · {session.lotName}</div>
          </div>
        </Card>
      </div>
    </FullScreen>
  )
}

function EarlyExitScreen({ session, stats, onClose, onAccept, onKeep, onInfo }) {
  return (
    <FullScreen
      footer={(
        <div className="space-y-2">
          <Button onClick={onAccept} className="min-h-12 w-full rounded-xl">
            Accept {money(stats.creditBack)} credit
          </Button>
          <Button variant="ghost" size="bare" onClick={onKeep} className="min-h-11 w-full text-sm text-muted-foreground">
            Keep my session
          </Button>
        </div>
      )}
    >
      <ScreenHeader onClose={onClose} zone={session.zone} onInfo={onInfo} infoLabel="How credit works" />
      <div className="mb-1.5 text-xs font-bold tracking-wider text-accent-foreground">END PARKING EARLY</div>
      <h1 className="mb-2.5 text-3xl font-bold tracking-tight">Get time back.</h1>
      <p className="mb-6 text-xs leading-relaxed text-muted-foreground">
        End your session now and receive 50% of your unused parking time as ParkMobile credit.
      </p>
      <Card className="mb-3 space-y-3.5 bg-accent p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Time remaining</span>
          <span className="font-semibold">{stats.minsLeft} min</span>
        </div>
        <div className="flex items-center justify-between border-b border-border pb-3 text-xs">
          <span className="text-muted-foreground">Unused value</span>
          <span className="font-semibold">{money(stats.unusedValue)}</span>
        </div>
        <div className="flex items-end justify-between">
          <span className="pb-1 text-sm text-foreground">Your credit</span>
          <div className="text-right">
            <div className="text-2xl font-bold text-accent-foreground">{money(stats.creditBack)}</div>
            <div className="text-xs text-muted-foreground">Added to your ParkMobile account instantly</div>
          </div>
        </div>
      </Card>
      <div className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>Ending your session cannot be undone. Credit does not expire.</span>
      </div>
    </FullScreen>
  )
}

export default function ParkingSheet(props) {
  const { screen } = props
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  if (screen === 'confirm') {
    return (
      <ConfirmScreen
        lot={props.booking}
        durationHours={props.durationHours}
        onDuration={props.onDuration}
        onClose={() => props.onScreen('lot-detail')}
        onPay={props.onPay}
        onInfo={() => props.onToast(`${props.booking.name}: ${props.booking.permitRule}`)}
      />
    )
  }
  if (screen === 'started' && props.session) {
    return (
      <StartedScreen
        session={props.session}
        onView={() => props.onScreen('active-timer')}
        onMap={() => props.onScreen('home')}
      />
    )
  }
  if (screen === 'extend-confirm' && props.session) {
    return <ExtendScreen session={props.session} hourlyRate={props.extensionRate} secondsRemaining={props.secondsRemaining} onClose={() => props.onScreen('active-timer')} onConfirm={props.onExtend} />
  }
  if (screen === 'active-timer' && props.session) {
    return (
      <TimerScreen
        session={props.session}
        secondsRemaining={props.secondsRemaining}
        onClose={() => props.onScreen('home')}
        onExtend={() => props.onScreen('extend-confirm')}
        onLeave={() => props.onScreen('early-exit')}
        onInfo={() => props.onToast(`Active in ${props.session.lotName} · Zone ${props.session.zone}`)}
      />
    )
  }
  if (screen === 'early-exit' && props.session) {
    return (
      <EarlyExitScreen
        session={props.session}
        stats={props.earlyExit}
        onClose={() => props.onScreen('active-timer')}
        onAccept={props.onAcceptCredit}
        onKeep={() => props.onScreen('active-timer')}
        onInfo={() => props.onToast('50% of unused session time is refunded as instant credit.')}
      />
    )
  }
  if (screen === 'lot-detail') {
    return (
      <LotDetail
        lot={props.inspected}
        destination={props.destination}
        isStaleData={props.isStaleData}
        recommendation={props.recommendation}
        onClose={() => props.onScreen('home')}
        onPark={props.onPark}
        onDirections={props.onDirections}
        onAlternatives={() => props.onScreen('alternatives')}
      />
    )
  }
  if (screen === 'alternatives') {
    return (
      <Alternatives
        lots={props.lots}
        inspected={props.inspected}
        isStaleData={props.isStaleData}
        onClose={() => props.onScreen('lot-detail')}
        onChoose={props.onChoose}
        onDirections={props.onDirections}
        routeOrigin={props.routeOrigin}
      />
    )
  }
  return (
    <HomeScreen
      collapsed={props.homeCollapsed}
      onCollapsed={props.onHomeCollapsed}
      destination={props.destination}
      destinations={props.destinations}
      permit={props.permit}
      permits={props.permits}
      onDestination={props.onDestination}
      onPermit={props.onPermit}
      onFind={props.onFind}
      onRecommend={props.onRecommend}
      locatingForRecommendation={props.locatingForRecommendation}
    />
  )
}
