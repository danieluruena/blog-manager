import { describe, expect, it } from "vitest"

import {
  DEFAULT_COVER_POSITION,
  dragCoverPosition,
  nudgeCoverPosition,
} from "../../src/client/lib/cover-position"

describe("posición de la portada", () => {
  it("desplaza la ventana en sentido contrario al arrastre", () => {
    expect(dragCoverPosition({ x: 50, y: 50 }, -200, 100, 400, 200)).toEqual({
      x: 100,
      y: 0,
    })
    expect(dragCoverPosition({ x: 50, y: 50 }, 200, -100, 400, 200)).toEqual({
      x: 0,
      y: 100,
    })
  })

  it("limita el encuadre al rango 0-100", () => {
    expect(dragCoverPosition({ x: 90, y: 10 }, -500, 500, 400, 200)).toEqual({
      x: 100,
      y: 0,
    })
    expect(dragCoverPosition({ x: 10, y: 90 }, 500, -500, 400, 200)).toEqual({
      x: 0,
      y: 100,
    })
  })

  it("ignora medidas no válidas", () => {
    expect(dragCoverPosition(DEFAULT_COVER_POSITION, 10, 10, 0, 0)).toBe(DEFAULT_COVER_POSITION)
  })

  it("mueve el encuadre con las flechas y redondea", () => {
    expect(nudgeCoverPosition({ x: 50, y: 50 }, -2, 10)).toEqual({ x: 48, y: 60 })
    expect(nudgeCoverPosition({ x: 99, y: 1 }, 2, -2)).toEqual({ x: 100, y: 0 })
  })
})
