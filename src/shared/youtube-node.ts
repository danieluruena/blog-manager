import { mergeAttributes, Node } from "@tiptap/core"

import {
  DEFAULT_YOUTUBE_TITLE,
  normalizeYouTubeStart,
  parseYouTubeVideo,
  YOUTUBE_VIDEO_ID_PATTERN,
  youtubeEmbedUrl,
} from "./youtube"

export const YOUTUBE_EMBED_STYLE = "width: 100%; aspect-ratio: 16 / 9; border: 0"

/** Nodo de vídeo incrustado de YouTube (iframe sin cookies). */
export const YouTube = Node.create({
  name: "youtube",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      videoId: {
        default: null,
      },
      start: {
        default: null,
      },
      title: {
        default: DEFAULT_YOUTUBE_TITLE,
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: "iframe[src]",
        getAttrs: (element) => {
          const video = parseYouTubeVideo(element.getAttribute("src") ?? "")

          if (!video) {
            return false
          }

          return {
            videoId: video.videoId,
            start: video.startSeconds,
            title: element.getAttribute("title") || DEFAULT_YOUTUBE_TITLE,
          }
        },
      },
    ]
  },

  renderHTML({ node }) {
    const rawId = typeof node.attrs.videoId === "string" ? node.attrs.videoId : ""
    const video = parseYouTubeVideo(rawId)

    if (!video || !YOUTUBE_VIDEO_ID_PATTERN.test(video.videoId)) {
      return ["div", { class: "youtube-embed-invalid" }, "Vídeo de YouTube no válido"]
    }

    const start = normalizeYouTubeStart(node.attrs.start)
    const rawTitle = typeof node.attrs.title === "string" ? node.attrs.title.trim() : ""
    const title = rawTitle || DEFAULT_YOUTUBE_TITLE

    return [
      "iframe",
      mergeAttributes({
        src: youtubeEmbedUrl(video.videoId, start),
        title,
        class: "youtube-embed",
        loading: "lazy",
        allowfullscreen: "true",
        allow:
          "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
        referrerpolicy: "strict-origin-when-cross-origin",
        style: YOUTUBE_EMBED_STYLE,
      }),
    ]
  },
})
