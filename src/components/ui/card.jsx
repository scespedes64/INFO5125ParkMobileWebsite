import { cn } from '../../lib/utils.js'

// shadcn/ui Card, with compact spacing for parking screens.
export function Card({ className, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn('rounded-2xl border border-border bg-card text-card-foreground shadow-sm', className)}
      {...props}
    />
  )
}
