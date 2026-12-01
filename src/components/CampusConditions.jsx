import { useEffect, useRef, useState } from 'react'
import { Settings } from 'lucide-react'
import { Button } from './ui/button.jsx'
import { Card } from './ui/card.jsx'

export default function CampusConditions({ isPeakHours, isStaleData, onPeak, onStale }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!open) return

    function dismissOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false)
    }

    function dismissOnEscape(event) {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }

    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [open])

  return (
    <div className="relative shrink-0" ref={root}>
      <Button
        ref={trigger}
        variant="outline"
        size="icon"
        aria-label="Campus conditions"
        aria-expanded={open}
        aria-controls="campus-conditions"
        onClick={() => setOpen((current) => !current)}
      >
        <Settings className="size-4" aria-hidden="true" />
      </Button>
      <Card id="campus-conditions" hidden={!open} className="absolute top-full right-0 mt-2 w-[min(17rem,calc(100vw-2rem))] p-3 shadow-lg">
        <h2 className="mb-2 text-sm font-semibold">Campus conditions</h2>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Campus hours">
          <Button variant={isPeakHours ? 'default' : 'outline'} className="px-2 text-xs" aria-pressed={isPeakHours} onClick={() => onPeak(true)}>Peak · 9 AM–3 PM</Button>
          <Button variant={isPeakHours ? 'outline' : 'default'} className="px-2 text-xs" aria-pressed={!isPeakHours} onClick={() => onPeak(false)}>Off-peak</Button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Occupancy data">
          <Button variant={isStaleData ? 'outline' : 'default'} aria-pressed={!isStaleData} onClick={() => onStale(false)}>Live counts</Button>
          <Button variant="outline" className={isStaleData ? 'border-warning bg-warning/15 text-warning hover:bg-warning/20' : ''} aria-pressed={isStaleData} onClick={() => onStale(true)}>Stale data</Button>
        </div>
        {isStaleData && <p className="mt-2 text-xs text-warning">Occupancy hidden. Last reading over 5 min ago.</p>}
      </Card>
    </div>
  )
}
