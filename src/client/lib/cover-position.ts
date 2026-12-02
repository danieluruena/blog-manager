import type { CoverPosition } from "@shared/types"

export const DEFAULT_COVER_POSITION: CoverPosition = { x: 50, y: 50 }

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

/**
 * Calcula el nuevo encuadre al arrastrar la foto: mover el puntero hacia la
 * izquierda desplaza la ventana hacia la derecha (y viceversa).
 */
export function dragCoverPosition(
  start: CoverPosition,
  deltaX: number,
  deltaY: number,
  frameWidth: number,
  frameHeight: number,
): CoverPosition {
  if (frameWidth <= 0 || frameHeight <= 0) {
    return start
  }

  return {
    x: clamp(start.x - (deltaX / frameWidth) * 100),
    y: clamp(start.y - (deltaY / frameHeight) * 100),
  }
}

export function nudgeCoverPosition(
  position: CoverPosition,
  deltaX: number,
  deltaY: number,
): CoverPosition {
  return {
    x: clamp(position.x + deltaX),
    y: clamp(position.y + deltaY),
  }
}
