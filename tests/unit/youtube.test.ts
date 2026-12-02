import { describe, expect, it } from "vitest"

import {
  normalizeYouTubeVideoId,
  parseYouTubeTime,
  parseYouTubeVideo,
  youtubeEmbedUrl,
} from "../../src/shared/youtube"

describe("youtube", () => {
  it("extrae el ID de los enlaces habituales de YouTube", () => {
    expect(normalizeYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    )
    expect(normalizeYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=42")).toBe("dQw4w9WgXcQ")
    expect(normalizeYouTubeVideoId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ")
    expect(normalizeYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    )
    expect(normalizeYouTubeVideoId("https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share")).toBe(
      "dQw4w9WgXcQ",
    )
    expect(normalizeYouTubeVideoId("  dQw4w9WgXcQ  ")).toBe("dQw4w9WgXcQ")
  })

  it("rechaza dominios, esquemas e IDs que no son de YouTube", () => {
    expect(normalizeYouTubeVideoId("https://vimeo.com/123456")).toBeNull()
    expect(
      normalizeYouTubeVideoId("https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ"),
    ).toBeNull()
    expect(normalizeYouTubeVideoId("javascript:alert(1)")).toBeNull()
    expect(normalizeYouTubeVideoId("https://www.youtube.com/watch?v=corto")).toBeNull()
    expect(normalizeYouTubeVideoId("")).toBeNull()
  })

  it("extrae el segundo de inicio de t o start", () => {
    expect(parseYouTubeVideo("https://youtu.be/HBNQ-7S4cjY?t=996")).toEqual({
      videoId: "HBNQ-7S4cjY",
      startSeconds: 996,
    })
    expect(parseYouTubeVideo("https://www.youtube.com/watch?v=HBNQ-7S4cjY&t=1m36s")).toEqual({
      videoId: "HBNQ-7S4cjY",
      startSeconds: 96,
    })
    expect(parseYouTubeVideo("https://www.youtube.com/embed/HBNQ-7S4cjY?start=42")).toEqual({
      videoId: "HBNQ-7S4cjY",
      startSeconds: 42,
    })
    expect(parseYouTubeVideo("https://youtu.be/HBNQ-7S4cjY")).toEqual({
      videoId: "HBNQ-7S4cjY",
      startSeconds: null,
    })
  })

  it("interpreta tiempos en segundos o con unidades", () => {
    expect(parseYouTubeTime("996")).toBe(996)
    expect(parseYouTubeTime("1h2m3s")).toBe(3723)
    expect(parseYouTubeTime("2m")).toBe(120)
    expect(parseYouTubeTime("0")).toBeNull()
    expect(parseYouTubeTime("-3")).toBeNull()
    expect(parseYouTubeTime("abc")).toBeNull()
    expect(parseYouTubeTime("999999")).toBeNull()
  })

  it("construye la URL de embed sin cookies", () => {
    expect(youtubeEmbedUrl("dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    )
    expect(youtubeEmbedUrl("HBNQ-7S4cjY", 996)).toBe(
      "https://www.youtube-nocookie.com/embed/HBNQ-7S4cjY?start=996",
    )
  })
})
