import { describe, expect, it } from "vitest"

import { ApiError } from "../../src/server/lib/errors"
import { renderArticleHtml } from "../../src/server/lib/richtext"

function documentJson(content: unknown[]): string {
  return JSON.stringify({ type: "doc", content })
}

describe("rich text rendering", () => {
  it("convierte el documento Tiptap a HTML conservando fuentes y colores", () => {
    const html = renderArticleHtml(
      documentJson([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hola",
              marks: [
                {
                  type: "textStyle",
                  attrs: {
                    color: "#ff0000",
                    fontFamily: "Lora, serif",
                    fontSize: "24px",
                  },
                },
                { type: "bold" },
              ],
            },
          ],
        },
      ]),
    )

    expect(html).toContain("<p>")
    expect(html).toContain("Hola")
    expect(html).toContain("<strong>")
    expect(html).toMatch(/color:\s*#ff0000/i)
    expect(html).toContain("Lora, serif")
    expect(html).toContain("24px")
  })

  it("escapa el contenido de texto", () => {
    const html = renderArticleHtml(
      documentJson([
        {
          type: "paragraph",
          content: [{ type: "text", text: "<script>alert('xss')</script>" }],
        },
      ]),
    )

    expect(html).toContain("&lt;script&gt;")
    expect(html).not.toContain("<script>")
  })

  it("convierte un nodo de vídeo a HTML seguro", () => {
    const html = renderArticleHtml(
      documentJson([
        {
          type: "video",
          attrs: {
            src: "https://media.example.com/clip.webm",
            title: "Demostración",
          },
        },
      ]),
    )

    expect(html).toContain("<video")
    expect(html).toContain('src="https://media.example.com/clip.webm"')
    expect(html).toContain("controls")
    expect(html).toContain("playsinline")
    expect(html).toContain('title="Demostración"')
    expect(html).toContain("max-width: 100%")
  })

  it("convierte un nodo de YouTube en un iframe restringido", () => {
    const html = renderArticleHtml(
      documentJson([
        {
          type: "youtube",
          attrs: {
            videoId: "dQw4w9WgXcQ",
            title: "Demo <x>",
          },
        },
      ]),
    )

    expect(html).toContain("<iframe")
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"')
    expect(html).toContain('title="Demo &lt;x&gt;"')
    expect(html).toContain("allowfullscreen")
    expect(html).toContain('loading="lazy"')
    expect(html).toContain("aspect-ratio: 16 / 9")
  })

  it("convierte un nodo de YouTube con minuto de inicio", () => {
    const html = renderArticleHtml(
      documentJson([
        {
          type: "youtube",
          attrs: { videoId: "HBNQ-7S4cjY", start: 996 },
        },
      ]),
    )

    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/HBNQ-7S4cjY?start=996"')
  })

  it("rechaza vídeos de YouTube con un ID, una URL o un inicio no válidos", () => {
    expect(() =>
      renderArticleHtml(
        documentJson([
          { type: "youtube", attrs: { videoId: "https://evil.example/embed/dQw4w9WgXcQ" } },
        ]),
      ),
    ).toThrow(ApiError)

    expect(() =>
      renderArticleHtml(documentJson([{ type: "youtube", attrs: { videoId: "corto" } }])),
    ).toThrow(ApiError)

    for (const start of [-1, 1.5, "996", 999_999]) {
      expect(() =>
        renderArticleHtml(
          documentJson([{ type: "youtube", attrs: { videoId: "dQw4w9WgXcQ", start } }]),
        ),
      ).toThrow(ApiError)
    }
  })

  it("rechaza vídeos con URLs no permitidas", () => {
    expect(() =>
      renderArticleHtml(
        documentJson([{ type: "video", attrs: { src: "blob:http://localhost:5173/clip" } }]),
      ),
    ).toThrow(ApiError)
  })

  it("rechaza documentos inválidos", () => {
    expect(() => renderArticleHtml("no es json")).toThrow(ApiError)
    expect(() => renderArticleHtml(JSON.stringify({ type: "paragraph" }))).toThrow(ApiError)

    try {
      renderArticleHtml(JSON.stringify({ type: "doc", content: [{ type: "script" }] }))
      throw new Error("Debería haber fallado")
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
    }
  })
})
