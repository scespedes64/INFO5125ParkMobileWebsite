export default function ZonePill({ zone, size = 'md' }) {
  const small = size === 'sm'
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#1D1B26]/95 shadow-md ${small ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'}`}>
      <span className={`inline-flex items-center justify-center rounded-[4px] bg-[#8E7FF5] font-bold text-[#0F0D18] ${small ? 'h-3.5 w-3.5 text-[10px]' : 'h-4 w-4 text-[11px]'}`}>P</span>
      <span className="font-semibold tracking-tight text-white">{zone}</span>
    </div>
  )
}
