import { describe, expect, it } from "vitest"

import { normalizeYouTubeVideoId, youtubeEmbedUrl } from "../../src/shared/youtube"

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

  it("construye la URL de embed sin cookies", () => {
    expect(youtubeEmbedUrl("dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    )
  })
})
