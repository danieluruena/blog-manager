/** Utilidades puras de YouTube, sin dependencias de Tiptap. */

export const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/
export const YOUTUBE_EMBED_ORIGIN = "https://www.youtube-nocookie.com"
export const YOUTUBE_EMBED_PATH = "/embed/"
export const DEFAULT_YOUTUBE_TITLE = "Vídeo de YouTube"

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

/** Devuelve el ID de 11 caracteres de un vídeo de YouTube a partir de una URL o de un ID. */
export function normalizeYouTubeVideoId(value: string): string | null {
  const input = value.trim()

  if (!input) {
    return null
  }

  if (YOUTUBE_VIDEO_ID_PATTERN.test(input)) {
    return input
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

  return candidate && YOUTUBE_VIDEO_ID_PATTERN.test(candidate) ? candidate : null
}

export function youtubeEmbedUrl(videoId: string): string {
  return `${YOUTUBE_EMBED_ORIGIN}${YOUTUBE_EMBED_PATH}${videoId}`
}
