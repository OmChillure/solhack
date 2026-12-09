import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** The mark as a standalone file, same geometry and colour as TapeMark. */
const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10.25 15.25 74.5 69.5" width="745" height="695"><g fill="none" stroke="#3d3e43" stroke-width="8.5" stroke-linecap="round"><circle cx="50" cy="50" r="9"/><path d="M28.79 71.21 A30 30 0 0 0 80 50 A30 30 0 0 0 50 20 A30 30 0 0 0 20 50 L20 60 Q20 66 15 71.5"/></g></svg>`
const SVG_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(MARK_SVG)}`

function save(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}

/** Renders the mark onto a canvas, transparent background, 1490px wide. */
async function pngUrl(): Promise<string> {
  const img = new Image()
  img.src = SVG_URL
  await img.decode()
  const c = document.createElement('canvas')
  c.width = 1490
  c.height = 1390
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/png')
}

/**
 * Wraps the logo so holding and dragging it offers the file: while dragging, two drop spots open
 * under it (SVG, PNG). In Chrome, dropping on the desktop also saves the SVG.
 */
export function LogoDrag({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const [over, setOver] = useState<'svg' | 'png' | null>(null)

  const start = (e: DragEvent) => {
    e.stopPropagation()
    e.dataTransfer.effectAllowed = 'copy'
    e.dataTransfer.setData('DownloadURL', `image/svg+xml:tape-mark.svg:${SVG_URL}`)
    e.dataTransfer.setData('text/plain', MARK_SVG)
    const r = ref.current!.getBoundingClientRect()
    setAt({ x: r.left, y: r.bottom + 14 })
  }
  const end = () => {
    setAt(null)
    setOver(null)
  }
  const drop = async (kind: 'svg' | 'png', e: DragEvent) => {
    e.preventDefault()
    end()
    if (kind === 'svg') save(SVG_URL, 'tape-mark.svg')
    else save(await pngUrl(), 'tape-mark.png')
  }

  const spot = (kind: 'svg' | 'png', label: string) => (
    <div
      onDragOver={(e) => (e.preventDefault(), (e.dataTransfer.dropEffect = 'copy'), setOver(kind))}
      onDragLeave={() => setOver((o) => (o === kind ? null : o))}
      onDrop={(e) => drop(kind, e)}
      className={`grid place-items-center gap-1 w-[112px] h-[92px] rounded-[14px] border-2 border-dashed text-[13px] font-semibold transition-[background-color,border-color,transform] duration-150 ${
        over === kind ? 'border-[#3d3e43] bg-[#3d3e43] text-white scale-[1.04]' : 'border-[#c9cad0] bg-white text-[#3d3e43]'
      }`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
      </svg>
      {label}
    </div>
  )

  return (
    <>
      <span ref={ref} draggable onDragStart={start} onDragEnd={end} className="cursor-grab active:cursor-grabbing" title="Drag to download the logo">
        {children}
      </span>
      {at &&
        createPortal(
          <div
            className="fixed z-[1000] flex gap-2 p-2 rounded-[18px] bg-white/90 backdrop-blur border border-[#e4e5e9] shadow-[0_16px_40px_rgba(10,10,11,0.12)] animate-fade"
            style={{ left: at.x, top: at.y }}
            role="group"
            aria-label="Drop to download the logo"
          >
            {spot('svg', 'SVG')}
            {spot('png', 'PNG')}
          </div>,
          document.body,
        )}
    </>
  )
}
