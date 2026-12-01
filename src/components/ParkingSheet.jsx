import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowUpRight, Check, CheckCircle2, ChevronRight, Info, X } from 'lucide-react'
import { alternativeLots, tierClass } from '../lib/lots.js'
import { formatClock, formatCountdown, money } from '../lib/format.js'
import { VEHICLE } from '../data/vehicle.js'
import ZonePill from './ZonePill.jsx'

function SheetFrame({ children, footer, onClose }) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0B0D0C] text-white">
      <div className="flex shrink-0 justify-center pt-2 lg:hidden">
        <div className="h-1 w-9 rounded-full bg-white/20" />
      </div>
      {onClose && (
        <div className="flex shrink-0 items-center justify-end px-4 pt-2">
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-2">{children}</div>
      {footer && (
        <div className="shrink-0 border-t border-white/10 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
      )}
    </div>
  )
}

function IconButton({ children, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-full text-gray-300 hover:bg-white/10"
    >
      {children}
    </button>
  )
}

function ChoiceList({ label, value, detail, open, onToggle, children }) {
  return (
    <div className="mb-2">
      <div className="mb-1.5 text-[11px] font-medium text-gray-300">{label}</div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/10 bg-[#171A18] px-3.5 py-2.5 text-left"
      >
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-white">{value}</span>
          <span className="block truncate text-[10px] text-gray-400">{detail}</span>
        </span>
        <ChevronRight className={`h-4 w-4 shrink-0 text-gray-500 transition ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && <div className="mt-1.5 divide-y divide-white/5 overflow-hidden rounded-xl border border-white/15 bg-[#171A18]">{children}</div>}
    </div>
  )
}

function Segment({ pressed, onClick, children, tone = 'green' }) {
  const active = tone === 'amber'
    ? 'bg-amber-400 text-black'
    : 'bg-[#6CE094] text-[#0A140D]'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`min-h-11 rounded-lg px-2 text-[11px] font-bold ${pressed ? active : 'bg-[#171A18] text-gray-300'}`}
    >
      {children}
    </button>
  )
}

function HomeScreen({
  destination,
  destinations,
  permit,
  permits,
  walletCredit,
  isPeakHours,
  isStaleData,
  onDestination,
  onPermit,
  onPeak,
  onStale,
  onFind,
}) {
  const [picker, setPicker] = useState(null)
  return (
    <SheetFrame
      footer={(
        <button type="button" onClick={onFind} className="min-h-11 w-full rounded-xl bg-[#E8ECE9] text-sm font-bold text-[#0B0D0C]">
          Find parking
        </button>
      )}
    >
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-wider text-[#6CE094]">CORNELL COMMUTE</span>
        {walletCredit > 0 && (
          <span className="rounded-full bg-[#6CE094]/15 px-2 py-0.5 text-[11px] font-semibold text-[#6CE094]">
            Credit: {money(walletCredit)}
          </span>
        )}
      </div>
      <h2 className="mb-1 text-xl font-bold tracking-tight">Park near your destination.</h2>
      <p className="mb-3 text-xs leading-relaxed text-gray-400">
        Compare campus lots by permit, estimated availability, and walking time.
      </p>
      <ChoiceList
        label="Where are you headed?"
        value={destination.name}
        detail={destination.area}
        open={picker === 'destination'}
        onToggle={() => setPicker(picker === 'destination' ? null : 'destination')}
      >
        {destinations.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onDestination(item.id)
              setPicker(null)
            }}
            className={`flex min-h-11 w-full items-center justify-between px-3.5 text-left text-xs ${item.id === destination.id ? 'font-semibold text-[#6CE094]' : 'text-gray-200'}`}
          >
            <span>{item.name}</span>
            <span className="text-[10px] text-gray-500">{item.area}</span>
          </button>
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
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onPermit(item.id)
              setPicker(null)
            }}
            className={`flex min-h-11 w-full items-center justify-between gap-3 px-3.5 text-left text-xs ${item.id === permit.id ? 'font-semibold text-[#6CE094]' : 'text-gray-200'}`}
          >
            <span>{item.label}</span>
            <span className="text-right text-[10px] text-gray-500">{item.desc}</span>
          </button>
        ))}
      </ChoiceList>
      <div className="mb-1 text-[11px] font-medium text-gray-300">Campus conditions</div>
      <div className="grid grid-cols-2 gap-2">
        <Segment pressed={isPeakHours} onClick={() => onPeak(true)}>Peak · 9 AM–3 PM</Segment>
        <Segment pressed={!isPeakHours} onClick={() => onPeak(false)}>Off-peak</Segment>
        <Segment pressed={!isStaleData} onClick={() => onStale(false)}>Live counts</Segment>
        <Segment pressed={isStaleData} onClick={() => onStale(true)} tone="amber">Stale data</Segment>
      </div>
      {isStaleData && (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-300/90">
          Last reading is over 5 minutes old. Occupancy is hidden. Permit rules stay visible.
        </p>
      )}
    </SheetFrame>
  )
}

function LotDetail({ lot, destination, isStaleData, onClose, onPark, onAlternatives }) {
  const blocked = lot.status === 'full' || lot.status === 'unknown'
  return (
    <SheetFrame
      onClose={onClose}
      footer={blocked ? (
        <button type="button" onClick={onAlternatives} className="min-h-11 w-full rounded-xl bg-[#6CE094] text-sm font-bold text-[#0A140D]">
          See nearby alternatives
        </button>
      ) : (
        <div className="space-y-2">
          <button type="button" onClick={() => onPark(lot)} className="min-h-11 w-full rounded-xl bg-[#6CE094] text-sm font-bold text-[#0A140D]">
            Park here · Zone {lot.zone}
          </button>
          <button type="button" onClick={onAlternatives} className="min-h-11 w-full text-xs text-gray-400">
            Compare nearby alternatives
          </button>
        </div>
      )}
    >
      <div className="mb-3">
        <div className="text-[11px] font-bold tracking-wider text-[#6CE094]">ZONE {lot.zone}</div>
        <h2 className="text-xl font-bold tracking-tight">{lot.name}</h2>
        <p className="text-[11px] text-gray-500">{lot.subtitle}</p>
      </div>
      {lot.status === 'unknown' ? (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-500/35 bg-[#1D1B16] p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-amber-300">Availability unknown</div>
            <div className="text-[11px] text-gray-400">Last reading over 5 min ago. Occupancy hidden.</div>
          </div>
        </div>
      ) : lot.status === 'full' ? (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-[#D64545]/35 bg-[#1C1617] p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D64545] text-sm font-bold text-white">!</div>
          <div>
            <div className="text-sm font-bold">Full</div>
            <div className="text-[11px] text-gray-400">No spaces are currently estimated.</div>
          </div>
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-[#6CE094]/35 bg-[#15211A] p-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6CE094]/20 text-[#6CE094]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold">Est. {lot.available} spaces open</div>
            <div className="text-[11px] text-gray-400">
              {lot.occupied}/{lot.totalSpaces} occupied · ADA: {lot.adaOpen} open
            </div>
          </div>
        </div>
      )}
      <div className="divide-y divide-white/10 text-xs">
        <Row label="Permit" value={lot.permitRule} warn={!lot.isEligible} />
        <Row label={`Walk to ${destination.name}`} value={`${lot.walkTime} min walk`} />
        <Row label="Updated" value={lot.updatedLabel} />
        <Row label="Rate" value={`${money(lot.hourlyRate)}/hr`} />
      </div>
      {isStaleData && (
        <p className="mt-3 text-[11px] text-gray-500">Permit rules stay verified when the occupancy feed is stale.</p>
      )}
    </SheetFrame>
  )
}

function Row({ label, value, warn = false }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-gray-400">{label}</span>
      <span className={`text-right font-semibold ${warn ? 'text-amber-400' : 'text-white'}`}>{value}</span>
    </div>
  )
}

function Alternatives({ lots, inspected, isStaleData, onClose, onChoose }) {
  const options = alternativeLots(lots, inspected.id)
  return (
    <SheetFrame onClose={onClose}>
      <div className="text-[11px] font-bold tracking-wider text-[#6CE094]">NEARBY OPTIONS</div>
      <h2 className="text-xl font-bold tracking-tight">Nearby alternatives</h2>
      <p className="mb-3 text-[11px] text-gray-400">
        Compared with {inspected.name} · {inspected.walkTime} min walk
      </p>
      <div className="space-y-2.5">
        {options.map((lot, index) => {
          const recommended = index === 0 && !isStaleData && lot.status !== 'full' && lot.isEligible
          return (
            <button
              key={lot.id}
              type="button"
              onClick={() => onChoose(lot)}
              className={`w-full rounded-2xl border p-3.5 text-left ${recommended ? 'border-[#6CE094]/60 bg-[#15211A]' : 'border-white/10 bg-[#171A18]'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {recommended && (
                    <span className="mb-1 inline-block rounded-full bg-[#6CE094] px-2 py-0.5 text-[9px] font-extrabold tracking-wide text-[#0A140D] uppercase">
                      Recommended
                    </span>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-bold">{lot.name}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${tierClass(lot.tier)}`}>{lot.tier}</span>
                  </div>
                  <div className="text-[10px] text-gray-400">Zone {lot.zone} · {lot.walkTime} min walk</div>
                  <div className="truncate text-[10px] text-gray-500">{lot.shortRule}</div>
                  {!lot.isEligible && <div className="text-[10px] text-amber-400">Not eligible for your permit</div>}
                </div>
                <div className="shrink-0 text-right">
                  <div className={`text-sm font-extrabold tabular-nums ${countColor(lot)}`}>
                    {lot.status === 'unknown' ? 'Unknown' : `${lot.occupied}/${lot.totalSpaces}`}
                  </div>
                  <div className="text-[9px] text-gray-500">{lot.status === 'unknown' ? 'Stale >5m' : `${lot.available} open`}</div>
                </div>
              </div>
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-[10px] leading-snug text-gray-500">
        Availability is simulated and does not reserve a space. Posted signs govern. Lot outlines © OpenStreetMap contributors.
      </p>
    </SheetFrame>
  )
}

function countColor(lot) {
  if (lot.status === 'unknown') return 'text-amber-400'
  if (lot.status === 'nearly-full') return 'text-[#F59E0B]'
  if (lot.status === 'full') return 'text-[#E56B6F]'
  if (lot.tier === 'Yellow') return 'text-[#EAB308]'
  return 'text-[#6CE094]'
}

function FullScreen({ children, footer }) {
  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-col bg-[#0B0D0C] text-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5">{children}</div>
      <div className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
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
          <button type="button" onClick={onPay} className="min-h-11 w-full rounded-xl bg-[#6CE094] text-sm font-bold text-[#0A140D] shadow-lg shadow-[#6CE094]/15">
            Pay {money(total)}
          </button>
          <div className="mt-2 text-center text-[11px] text-gray-500">Secure payment · Apple Pay</div>
        </>
      )}
    >
      <ScreenHeader onClose={onClose} zone={lot.zone} onInfo={onInfo} infoLabel="Permit rules" />
      <div className="mb-1 text-[11px] font-bold tracking-wider text-[#6CE094]">
        ZONE {lot.zone} · {lot.tier.toUpperCase()} LOT
      </div>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Confirm parking</h1>
      <p className="mb-5 text-xs text-gray-400">{lot.name}</p>
      <div className="mb-3.5 space-y-3.5 rounded-2xl border border-white/10 bg-[#171A18] p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-400">Vehicle</span>
          <span className="font-semibold">{VEHICLE.label}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-400">Duration</span>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((hours) => (
              <button
                key={hours}
                type="button"
                onClick={() => onDuration(hours)}
                className={`min-h-11 min-w-11 rounded-lg px-2.5 text-xs font-semibold ${durationHours === hours ? 'bg-[#6CE094] text-[#0A140D]' : 'bg-[#232724] text-gray-300'}`}
              >
                {hours} hr
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-white/5 pt-1 text-sm">
          <span className="text-gray-400">Ends</span>
          <span className="font-semibold">{ends}</span>
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#171A18] p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-400">Payment</span>
          <span className="font-semibold">Apple Pay</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-400">Parking</span>
          <span>{money(parkingSubtotal)}</span>
        </div>
        <div className="flex items-center justify-between border-b border-white/10 pb-3 text-sm">
          <span className="text-gray-400">Service fee</span>
          <span>{money(lot.serviceFee)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-base text-gray-200">Total</span>
          <span className="text-lg font-bold">{money(total)}</span>
        </div>
      </div>
    </FullScreen>
  )
}

function StartedScreen({ session, onView, onMap }) {
  return (
    <FullScreen
      footer={(
        <div className="space-y-2">
          <button type="button" onClick={onView} className="min-h-11 w-full rounded-xl bg-[#6CE094] text-sm font-bold text-[#0A140D]">
            View active parking
          </button>
          <button type="button" onClick={onMap} className="min-h-11 w-full text-xs text-gray-400">
            Back to campus map
          </button>
        </div>
      )}
    >
      <div className="flex h-full flex-col items-center justify-center py-8 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#6CE094]/30 bg-[#173322]">
          <Check className="h-8 w-8 text-[#6CE094]" />
        </div>
        <h1 className="mb-2 text-2xl font-bold tracking-tight">Parking started</h1>
        <p className="mb-7 max-w-[260px] text-xs leading-relaxed text-gray-400">
          You&apos;re parked in zone {session.zone} until {formatClock(session.endsAtMs)}.
        </p>
        <div className="mb-4 flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#171A18] p-4">
          <div className="text-left">
            <div className="text-xs font-medium text-gray-300">Amount paid</div>
            <div className="mt-0.5 text-[11px] text-gray-500">Apple Pay · {VEHICLE.plate}</div>
          </div>
          <div className="text-2xl font-bold text-[#6CE094]">{money(session.totalPaid)}</div>
        </div>
        <div className="w-full space-y-3 px-1 text-xs">
          <div className="flex items-center justify-between border-b border-white/10 py-2">
            <span className="text-gray-400">Zone</span>
            <span className="font-semibold">{session.zone}</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-gray-400">Time purchased</span>
            <span className="font-semibold">{session.durationHours} {session.durationHours === 1 ? 'hour' : 'hours'}</span>
          </div>
        </div>
      </div>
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
        <button type="button" onClick={onLeave} className="flex min-h-11 w-full items-center justify-between rounded-xl bg-[#6CE094] px-3.5 text-left text-[#0A140D]">
          <span className="flex items-center gap-2.5">
            <ArrowUpRight className="h-4 w-4 shrink-0" />
            <span>
              <span className="block text-xs font-extrabold leading-tight">Leaving early?</span>
              <span className="block text-[10px] font-medium leading-tight opacity-85">End your session and get credit back</span>
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </button>
      )}
    >
      <ScreenHeader onClose={onClose} zone={session.zone} onInfo={onInfo} infoLabel="Session details" />
      <div className="flex flex-col items-center">
        <div className="relative flex h-48 w-48 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 190 190" aria-hidden="true">
            <circle cx="95" cy="95" r={radius} stroke="#1E2420" strokeWidth="8" fill="none" />
            <circle
              cx="95"
              cy="95"
              r={radius}
              stroke="#6CE094"
              strokeWidth="8"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold tracking-tight tabular-nums">{formatCountdown(secondsRemaining)}</span>
            <span className="mt-1 text-xs text-gray-400">Ends {formatClock(session.endsAtMs)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onExtend}
          className="mt-5 min-h-11 w-full rounded-xl border border-[#6CE094]/60 text-xs font-semibold text-[#6CE094]"
        >
          Extend parking (+30 min)
        </button>
        <div className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#171A18] p-3.5">
          <div className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-extrabold tracking-wider text-[#0B0D0C]">{VEHICLE.plate}</div>
          <div className="text-left">
            <div className="text-xs font-semibold">{VEHICLE.region} · {VEHICLE.name}</div>
            <div className="text-[11px] text-gray-400">Parked in zone {session.zone} · {session.lotName}</div>
          </div>
        </div>
      </div>
    </FullScreen>
  )
}

function EarlyExitScreen({ session, stats, onClose, onAccept, onKeep, onInfo }) {
  return (
    <FullScreen
      footer={(
        <div className="space-y-2">
          <button type="button" onClick={onAccept} className="min-h-11 w-full rounded-xl bg-[#6CE094] text-sm font-bold text-[#0A140D]">
            Accept {money(stats.creditBack)} credit
          </button>
          <button type="button" onClick={onKeep} className="min-h-11 w-full text-xs text-gray-400">
            Keep my session
          </button>
        </div>
      )}
    >
      <ScreenHeader onClose={onClose} zone={session.zone} onInfo={onInfo} infoLabel="How credit works" />
      <div className="mb-1.5 text-[11px] font-bold tracking-wider text-[#6CE094]">END PARKING EARLY</div>
      <h1 className="mb-2.5 text-3xl font-bold tracking-tight">Get time back.</h1>
      <p className="mb-6 text-xs leading-relaxed text-gray-400">
        End your session now and receive 50% of your unused parking time as ParkMobile credit.
      </p>
      <div className="mb-3 space-y-3.5 rounded-2xl border border-white/10 bg-[#171A18] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-400">Time remaining</span>
          <span className="font-semibold">{stats.minsLeft} min</span>
        </div>
        <div className="flex items-center justify-between border-b border-white/10 pb-3 text-xs">
          <span className="text-gray-400">Unused value</span>
          <span className="font-semibold">{money(stats.unusedValue)}</span>
        </div>
        <div className="flex items-end justify-between">
          <span className="pb-1 text-sm text-gray-200">Your credit</span>
          <div className="text-right">
            <div className="text-2xl font-bold text-[#6CE094]">{money(stats.creditBack)}</div>
            <div className="text-[10px] text-gray-500">Added to your ParkMobile account instantly</div>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 px-1 text-[11px] text-gray-500">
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
  if (screen === 'active-timer' && props.session) {
    return (
      <TimerScreen
        session={props.session}
        secondsRemaining={props.secondsRemaining}
        onClose={() => props.onScreen('home')}
        onExtend={props.onExtend}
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
        onClose={() => props.onScreen('home')}
        onPark={props.onPark}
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
      />
    )
  }
  return (
    <HomeScreen
      destination={props.destination}
      destinations={props.destinations}
      permit={props.permit}
      permits={props.permits}
      walletCredit={props.walletCredit}
      isPeakHours={props.isPeakHours}
      isStaleData={props.isStaleData}
      onDestination={props.onDestination}
      onPermit={props.onPermit}
      onPeak={props.onPeak}
      onStale={props.onStale}
      onFind={props.onFind}
    />
  )
}
