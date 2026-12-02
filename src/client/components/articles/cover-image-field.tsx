import type { CoverPosition } from "@shared/types"
import { Crosshair, ImagePlus, Loader2, Move, RefreshCw, Trash2 } from "lucide-react"
import { useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent } from "react"

import {
  DEFAULT_COVER_POSITION,
  dragCoverPosition,
  nudgeCoverPosition,
} from "../../lib/cover-position"
import { Button } from "../ui/button"

type CoverImageFieldProps = {
  value: string | null
  position: CoverPosition
  disabled?: boolean
  onChange: (value: string | null) => void
  onPositionChange: (position: CoverPosition) => void
  onSelect: (file: File) => Promise<string>
}

export function CoverImageField({
  value,
  position,
  disabled = false,
  onChange,
  onPositionChange,
  onSelect,
}: CoverImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    pointerX: number
    pointerY: number
    position: CoverPosition
  } | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const isBusy = disabled || isProcessing

  async function handleFile(file: File | undefined): Promise<void> {
    if (!file) {
      return
    }

    setIsProcessing(true)
    const previous = value

    try {
      const url = await onSelect(file)

      if (previous?.startsWith("blob:")) {
        URL.revokeObjectURL(previous)
      }

      onChange(url)
      onPositionChange(DEFAULT_COVER_POSITION)
    } catch {
      // onSelect ya muestra el error de optimización.
    } finally {
      setIsProcessing(false)

      if (inputRef.current) {
        inputRef.current.value = ""
      }
    }
  }

  function remove(): void {
    if (value?.startsWith("blob:")) {
      URL.revokeObjectURL(value)
    }

    onChange(null)
    onPositionChange(DEFAULT_COVER_POSITION)
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (isBusy || (event.target as HTMLElement).closest("button")) {
      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      position,
    }
    setIsDragging(true)
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current
    const frame = frameRef.current

    if (!drag || !frame) {
      return
    }

    const rect = frame.getBoundingClientRect()
    const next = dragCoverPosition(
      drag.position,
      event.clientX - drag.pointerX,
      event.clientY - drag.pointerY,
      rect.width,
      rect.height,
    )

    if (next.x !== position.x || next.y !== position.y) {
      onPositionChange(next)
    }
  }

  function onPointerEnd(): void {
    dragRef.current = null
    setIsDragging(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const step = event.shiftKey ? 10 : 2
    const deltas: Record<string, CoverPosition> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }
    const delta = deltas[event.key]

    if (!delta) {
      return
    }

    event.preventDefault()
    onPositionChange(nudgeCoverPosition(position, delta.x, delta.y))
  }

  return (
    <div className="max-w-2xl space-y-1.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        aria-label="Imagen de portada"
        className="hidden"
        onChange={(event) => {
          void handleFile(event.target.files?.[0])
        }}
      />

      {value ? (
        <div
          ref={frameRef}
          role="group"
          aria-label="Encuadre de la portada. Arrastra o usa las flechas para mover la imagen."
          tabIndex={0}
          title="Arrastra para ajustar el encuadre · flechas para moverlo"
          className={`relative overflow-hidden rounded-lg border border-line bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
            isBusy ? "" : isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          <img
            src={value}
            alt="Portada del artículo"
            draggable={false}
            className="aspect-video w-full touch-none object-cover select-none"
            style={{ objectPosition: `${position.x}% ${position.y}%` }}
          />
          <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-medium text-white/90">
            <Move className="size-3" />
            Arrastra para encuadrar
          </span>
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2">
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => onPositionChange(DEFAULT_COVER_POSITION)}
              disabled={
                isBusy ||
                (position.x === DEFAULT_COVER_POSITION.x && position.y === DEFAULT_COVER_POSITION.y)
              }
            >
              <Crosshair className="size-3" />
              Centrar
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => inputRef.current?.click()}
              disabled={isBusy}
            >
              {isProcessing ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <RefreshCw className="size-3" />
              )}
              Cambiar
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={remove}
              disabled={isBusy}
            >
              <Trash2 className="size-3" />
              Quitar
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isBusy}
          className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface-2/50 text-muted-foreground transition-colors hover:border-brand/60 hover:text-ink disabled:pointer-events-none disabled:opacity-50"
        >
          {isProcessing ? (
            <Loader2 className="size-6 animate-spin" />
          ) : (
            <ImagePlus className="size-6" />
          )}
          <span className="text-xs font-medium">
            {isProcessing ? "Optimizando…" : "Elegir imagen de portada"}
          </span>
          <span className="text-[10px]">JPEG, PNG, WebP o AVIF</span>
        </button>
      )}
    </div>
  )
}
