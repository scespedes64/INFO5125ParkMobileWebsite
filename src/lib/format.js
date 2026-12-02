export function money(value) {
  return `$${Number(value).toFixed(2)}`
}

export function formatCountdown(totalSecs) {
  const safe = Math.max(0, Math.floor(totalSecs))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatClock(ms) {
  return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function earlyExitCredit(session, secondsRemaining) {
  if (!session || session.purchasedSeconds <= 0) {
    return { minsLeft: 0, unusedValue: 0, creditBack: 0 }
  }
  const fraction = Math.min(1, Math.max(0, secondsRemaining / session.purchasedSeconds))
  const unusedValue = Number((fraction * session.parkingSubtotal).toFixed(2))
  const creditBack = Number((unusedValue * 0.5).toFixed(2))
  return {
    minsLeft: Math.max(0, Math.round(secondsRemaining / 60)),
    unusedValue,
    creditBack,
  }
}

export function extensionCost(hourlyRate) {
  return Math.round(hourlyRate * 50) / 100
}

export function extendSession(session, hourlyRate) {
  const addedSeconds = 30 * 60
  const cost = extensionCost(hourlyRate)
  return {
    ...session,
    hourlyRate,
    endsAtMs: session.endsAtMs + addedSeconds * 1000,
    totalSeconds: session.totalSeconds + addedSeconds,
    purchasedSeconds: session.purchasedSeconds + addedSeconds,
    durationHours: session.durationHours + 0.5,
    parkingSubtotal: Number((session.parkingSubtotal + cost).toFixed(2)),
    totalPaid: Number((session.totalPaid + cost).toFixed(2)),
  }
}
