/** Utilidades puras de YouTube, sin dependencias de Tiptap. */

export const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/
export const YOUTUBE_EMBED_ORIGIN = "https://www.youtube-nocookie.com"
export const YOUTUBE_EMBED_PATH = "/embed/"
export const DEFAULT_YOUTUBE_TITLE = "Vídeo de YouTube"
export const MAX_YOUTUBE_START_SECONDS = 86_400

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
  "www.youtu.be",
])

const TIME_UNITS_PATTERN = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i

export type YouTubeVideo = {
  videoId: string
  /** Segundo en el que debe empezar la reproducción, o `null` si es desde el inicio. */
  startSeconds: number | null
}

function clampStart(value: number): number | null {
  return Number.isInteger(value) && value > 0 && value <= MAX_YOUTUBE_START_SECONDS ? value : null
}

/** Acepta `996`, `1m36s` o `1h2m3s`. Devuelve null si el formato no es válido. */
export function parseYouTubeTime(value: string | null | undefined): number | null {
  const input = value?.trim()

  if (!input) {
    return null
  }

  if (/^\d+$/.test(input)) {
    return clampStart(Number(input))
  }

  const match = TIME_UNITS_PATTERN.exec(input)

  if (!match || (!match[1] && !match[2] && !match[3])) {
    return null
  }

  const hours = Number(match[1] ?? 0)
  const minutes = Number(match[2] ?? 0)
  const seconds = Number(match[3] ?? 0)

  return clampStart(hours * 3600 + minutes * 60 + seconds)
}

export function normalizeYouTubeStart(value: unknown): number | null {
  return typeof value === "number" ? clampStart(value) : null
}

/** Devuelve el ID de 11 caracteres de un vídeo de YouTube a partir de una URL o de un ID. */
export function normalizeYouTubeVideoId(value: string): string | null {
  return parseYouTubeVideo(value)?.videoId ?? null
}

/**
 * Extrae el ID y el segundo de inicio de una URL de YouTube. Admite enlaces
 * `watch?v=`, `youtu.be`, `shorts`, `embed`, `live` y un ID suelto.
 */
export function parseYouTubeVideo(value: string): YouTubeVideo | null {
  const input = value.trim()

  if (!input) {
    return null
  }

  if (YOUTUBE_VIDEO_ID_PATTERN.test(input)) {
    return { videoId: input, startSeconds: null }
  }

  let url: URL

  try {
    url = new URL(input)
  } catch {
    return null
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null
  }

  const host = url.hostname.toLowerCase()

  if (!YOUTUBE_HOSTS.has(host)) {
    return null
  }

  const segments = url.pathname.split("/").filter(Boolean)
  let candidate: string | undefined

  if (host.endsWith("youtu.be")) {
    candidate = segments[0]
  } else if (
    segments[0] === "embed" ||
    segments[0] === "shorts" ||
    segments[0] === "live" ||
    segments[0] === "v"
  ) {
    candidate = segments[1]
  } else {
    candidate = url.searchParams.get("v") ?? undefined
  }

  if (!candidate || !YOUTUBE_VIDEO_ID_PATTERN.test(candidate)) {
    return null
  }

  const rawStart = url.searchParams.get("t") ?? url.searchParams.get("start")

  return { videoId: candidate, startSeconds: parseYouTubeTime(rawStart) }
}

export function youtubeEmbedUrl(videoId: string, startSeconds?: number | null): string {
  const base = `${YOUTUBE_EMBED_ORIGIN}${YOUTUBE_EMBED_PATH}${videoId}`
  const start = normalizeYouTubeStart(startSeconds)

  return start ? `${base}?start=${start}` : base
}
