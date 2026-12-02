import { readFileSync } from 'node:fs'
import { DESTINATIONS } from '../src/data/destinations.js'
import { PERMITS } from '../src/data/permits.js'
import { alternativeLots, buildCatalog, closestEligible, presentLots } from '../src/lib/lots.js'
import { earlyExitCredit, extensionCost, extendSession } from '../src/lib/format.js'

const parking = JSON.parse(readFileSync(new URL('../src/data/parking.geojson', import.meta.url), 'utf8'))
const catalog = buildCatalog(parking.features)
const ids = ['a-lot', 'hoy-road', 'forest-home', 'peterson-lot']
for (const id of ids) {
  const lot = catalog.find((item) => item.id === id)
  if (!lot) throw new Error(`missing featured lot ${id}`)
  if (!lot.positions || lot.positions.length < 4) throw new Error(`missing geometry for ${id}`)
  console.log(id, lot.name, lot.zone, lot.lat.toFixed(5), lot.lng.toFixed(5), `${lot.positions.length} pts`)
}

const zones = new Set(catalog.map((lot) => lot.zone))
if (zones.size !== catalog.length) throw new Error('duplicate zone numbers')

const morrill = DESTINATIONS.find((item) => item.id === 'morrill')
const peak = presentLots(catalog, {
  isPeakHours: true,
  isStaleData: false,
  destination: morrill,
  permitId: 'A_PERMIT',
})
const aLot = peak.find((lot) => lot.id === 'a-lot')
if (aLot.status !== 'full') throw new Error(`A Lot should be full at peak, got ${aLot.status}`)
if (!aLot.isEligible) throw new Error('A permit should be valid in A Lot')

const hoy = peak.find((lot) => lot.id === 'hoy-road')
if (hoy.status !== 'nearly-full') throw new Error(`Hoy should be nearly full, got ${hoy.status}`)

const yellow = presentLots(catalog, {
  isPeakHours: true,
  isStaleData: false,
  destination: morrill,
  permitId: 'YELLOW',
})
if (yellow.find((lot) => lot.id === 'a-lot').isEligible) throw new Error('Yellow permit should not enter A Lot')
if (yellow.find((lot) => lot.id === 'hoy-road').isEligible) throw new Error('Yellow permit should not enter Hoy')
if (!yellow.find((lot) => lot.id === 'forest-home').isEligible) throw new Error('Yellow permit should enter Forest Home')

const stale = presentLots(catalog, {
  isPeakHours: true,
  isStaleData: true,
  destination: morrill,
  permitId: 'A_PERMIT',
})
if (stale.some((lot) => lot.status !== 'unknown')) throw new Error('stale data should hide every count')
if (!stale.find((lot) => lot.id === 'a-lot').permitRule) throw new Error('stale lots should keep permit rules')

const offPeak = presentLots(catalog, {
  isPeakHours: false,
  isStaleData: false,
  destination: morrill,
  permitId: 'A_PERMIT',
})
if (offPeak.find((lot) => lot.id === 'a-lot').status === 'full') throw new Error('A Lot should open off peak')

const ranked = alternativeLots(peak, 'a-lot')
if (ranked[0].id === 'a-lot') throw new Error('alternatives should exclude the inspected lot')
if (ranked.some((lot, index) => index > 0 && lot.isEligible && !ranked[index - 1].isEligible)) {
  throw new Error('eligible lots should sort first')
}

const closest = closestEligible(peak)
if (!closest.isEligible) throw new Error('closest lot should be eligible')
if (peak.some((lot) => lot.walkTime < 1)) throw new Error('walk time should be at least 1 minute')

const session = { purchasedSeconds: 3600, parkingSubtotal: 4 }
const credit = earlyExitCredit(session, 42 * 60)
if (credit.unusedValue !== 2.8) throw new Error(`expected $2.80 unused, got ${credit.unusedValue}`)
if (credit.creditBack !== 1.4) throw new Error(`expected $1.40 credit, got ${credit.creditBack}`)

const ada = PERMITS.find((item) => item.id === 'ADA')
if (!ada) throw new Error('missing ADA permit')

console.log(`lots ${catalog.length} ok, closest to Morrill is ${closest.name} (${closest.walkTime} min)`)

// Extension purchases must keep the timer, paid amount and credit basis in sync.
const original = { endsAtMs: 1000000, totalSeconds: 3600, purchasedSeconds: 3600, durationHours: 1, parkingSubtotal: 3.55, totalPaid: 4, lotId: 'hoy-road' }
const extended = extendSession(original, 3.55)
if (extensionCost(3.55) !== 1.78) throw new Error('extension should round to cents consistently')
if (extended.endsAtMs !== 2800000 || extended.purchasedSeconds !== 5400 || extended.totalSeconds !== 5400) throw new Error('extension time is inconsistent')
if (extended.totalPaid !== 5.78 || extended.parkingSubtotal !== 5.33 || extended.durationHours !== 1.5) throw new Error('extension payment is inconsistent')
if (original.totalPaid !== 4 || original.purchasedSeconds !== 3600) throw new Error('extension mutated the original session')
const twice = extendSession(extended, 3.55)
if (twice.totalPaid !== 7.56 || twice.purchasedSeconds !== 7200) throw new Error('repeated extension should accumulate')
if (earlyExitCredit(extendSession({ ...original, parkingSubtotal: 4, totalPaid: 4.45 }, 4), 2700).creditBack !== 1.5) throw new Error('credit should include purchased extension time and value')
console.log('extension amounts, repeated purchases and early-exit credit ok')
