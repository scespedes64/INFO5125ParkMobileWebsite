import { Badge } from './ui/badge.jsx'

export default function ZonePill({ zone, size = 'md' }) {
  const small = size === 'sm'
  return (
    <Badge variant="secondary" className={small ? 'px-2 py-0.5' : 'px-3 py-1.5'}>
      <span aria-hidden="true" className="inline-flex size-4 items-center justify-center rounded bg-primary text-[10px] font-bold text-primary-foreground">P</span>
      {zone}
    </Badge>
  )
}
