import type { Editor, JSONContent } from "@tiptap/core"
import { CharacterCount } from "@tiptap/extension-character-count"
import { Placeholder } from "@tiptap/extension-placeholder"
import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import { articleExtensions } from "@shared/richtext"
import { parseYouTubeVideo } from "@shared/youtube"
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Code2,
  Eraser,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  SquarePlay,
  Strikethrough,
  Underline,
  Undo2,
  Video,
} from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  getMaxEditorHeight,
  MIN_EDITOR_HEIGHT,
  useEditorHeight,
} from "../../hooks/use-editor-height"

import { countWords } from "../../lib/text"
import {
  DEFAULT_FONT_VALUE,
  FONT_SIZES,
  HIGHLIGHT_COLORS,
  TEXT_COLORS,
} from "../../lib/editor-options"
import { loadFontsFromRichText, loadGoogleFont } from "../../lib/font-loading"
import type { VideoOptimizationHandlers } from "../../lib/video-optimization"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"
import { Input } from "../ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { FontPicker } from "./font-picker"

type TiptapEditorProps = {
  initialJson: string | null
  initialHtml: string
  onChange: (bodyJson: string) => void
  onUploadImage: (file: File) => Promise<string>
  onOptimizeVideo: (file: File, handlers: VideoOptimizationHandlers) => void
}

function initialContent(initialJson: string | null, initialHtml: string): JSONContent | string {
  if (initialJson) {
    try {
      const parsed = JSON.parse(initialJson) as JSONContent

      if (parsed?.type === "doc") {
        return parsed
      }
    } catch {
      // Se usa el HTML de respaldo.
    }
  }

  return initialHtml || "<p></p>"
}

function normalizeUrl(value: string): string {
  const url = value.trim()

  if (!url) {
    return ""
  }

  if (/^(https?:|mailto:|tel:)/i.test(url) || url.startsWith("/") || url.startsWith("#")) {
    return url
  }

  return `https://${url}`
}

function formatVideoTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const padded = (value: number) => String(value).padStart(2, "0")

  return hours > 0
    ? `${hours}:${padded(minutes)}:${padded(seconds)}`
    : `${minutes}:${padded(seconds)}`
}

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={active ? "bg-surface-2 text-ink" : "text-muted-foreground hover:text-ink"}
    >
      {children}
    </Button>
  )
}

function ToolbarSeparator() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-line" />
}

export function TiptapEditor({
  initialJson,
  initialHtml,
  onChange,
  onUploadImage,
  onOptimizeVideo,
}: TiptapEditorProps) {
  const onChangeRef = useRef(onChange)
  const onUploadImageRef = useRef(onUploadImage)
  const onOptimizeVideoRef = useRef(onOptimizeVideo)
  const editorRef = useRef<Editor | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef<Set<string>>(new Set())
  const textColorInputRef = useRef<HTMLInputElement>(null)
  const highlightInputRef = useRef<HTMLInputElement>(null)
  const editorHeight = useEditorHeight()
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkValue, setLinkValue] = useState("")
  const [youtubeOpen, setYoutubeOpen] = useState(false)
  const [youtubeValue, setYoutubeValue] = useState("")
  const [youtubeError, setYoutubeError] = useState<string | null>(null)

  onChangeRef.current = onChange
  onUploadImageRef.current = onUploadImage
  onOptimizeVideoRef.current = onOptimizeVideo

  useEffect(() => {
    const previewUrls = previewUrlsRef.current

    return () => {
      for (const url of previewUrls) {
        URL.revokeObjectURL(url)
      }

      previewUrls.clear()
    }
  }, [])

  async function insertImages(files: File[]) {
    const current = editorRef.current

    if (!current) {
      return
    }

    const sources: string[] = []

    for (const file of files) {
      try {
        sources.push(await onUploadImageRef.current(file))
      } catch {
        // El toast de error lo muestra el manejador de subida.
      }
    }

    if (sources.length === 0 || current.isDestroyed) {
      return
    }

    // Se insertan en una sola transacción: insertar de una en una deja la
    // selección sobre la imagen anterior y la siguiente la reemplazaría.
    current
      .chain()
      .focus()
      .insertContent(sources.map((src) => ({ type: "image" as const, attrs: { src } })))
      .run()
  }

  function replaceVideoSrc(editor: Editor, previousSrc: string, nextSrc: string): boolean {
    if (editor.isDestroyed) {
      return false
    }

    let found = false

    editor.state.doc.descendants((node, pos) => {
      if (found) {
        return false
      }

      if (node.type.name !== "video" || node.attrs.src !== previousSrc) {
        return undefined
      }

      const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        src: nextSrc,
      })

      tr.setMeta("addToHistory", false)
      editor.view.dispatch(tr)
      found = true
      return false
    })

    return found
  }

  function removeVideoNode(editor: Editor, src: string): void {
    if (editor.isDestroyed) {
      return
    }

    const positions: Array<{ pos: number; size: number }> = []

    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "video" && node.attrs.src === src) {
        positions.push({ pos, size: node.nodeSize })
      }

      return undefined
    })

    if (positions.length === 0) {
      return
    }

    const tr = editor.state.tr

    for (const { pos, size } of positions.sort((left, right) => right.pos - left.pos)) {
      tr.delete(pos, pos + size)
    }

    tr.setMeta("addToHistory", false)
    editor.view.dispatch(tr)
  }

  function insertVideos(files: File[]): void {
    const current = editorRef.current

    if (!current || current.isDestroyed) {
      return
    }

    for (const file of files) {
      const previewUrl = URL.createObjectURL(file)

      previewUrlsRef.current.add(previewUrl)
      current
        .chain()
        .focus()
        .insertContent({ type: "video", attrs: { src: previewUrl } })
        .run()

      onOptimizeVideoRef.current(file, {
        onComplete: (optimizedUrl) => {
          const applied = replaceVideoSrc(current, previewUrl, optimizedUrl)

          previewUrlsRef.current.delete(previewUrl)
          setTimeout(() => URL.revokeObjectURL(previewUrl), 1000)

          return applied
        },
        onCancel: () => {
          removeVideoNode(current, previewUrl)
          previewUrlsRef.current.delete(previewUrl)
          setTimeout(() => URL.revokeObjectURL(previewUrl), 1000)
        },
      })
    }
  }

  function loadFontsFromHtml(html: string | undefined): void {
    if (!html) {
      return
    }

    for (const match of html.matchAll(/font-family\s*:\s*([^;]+)/gi)) {
      const family = match[1]?.trim()

      if (family) {
        loadGoogleFont(family)
      }
    }
  }

  function handleFiles(
    files: FileList | null | undefined,
    event: ClipboardEvent | DragEvent,
  ): boolean {
    const list = files ? Array.from(files) : []
    const images = list.filter((file) => file.type.startsWith("image/"))
    const videos = list.filter((file) => file.type.startsWith("video/"))

    if (images.length === 0 && videos.length === 0) {
      return false
    }

    event.preventDefault()

    if (images.length > 0) {
      void insertImages(images)
    }

    if (videos.length > 0) {
      insertVideos(videos)
    }

    return true
  }

  const editor = useEditor({
    extensions: [
      ...articleExtensions,
      Placeholder.configure({ placeholder: "Escribe el contenido del artículo…" }),
      CharacterCount,
    ],
    content: initialContent(initialJson, initialHtml),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "tiptap",
        role: "textbox",
        "aria-label": "Contenido del artículo",
        "aria-multiline": "true",
      },
      handlePaste: (_view, event) => {
        loadFontsFromHtml(event.clipboardData?.getData("text/html"))

        const text = event.clipboardData?.getData("text/plain")?.trim()
        const video = text ? parseYouTubeVideo(text) : null

        if (video) {
          event.preventDefault()
          editorRef.current
            ?.chain()
            .focus()
            .insertContent({
              type: "youtube",
              attrs: { videoId: video.videoId, start: video.startSeconds },
            })
            .run()
          return true
        }

        return handleFiles(event.clipboardData?.files, event)
      },
      handleDrop: (_view, event) => handleFiles(event.dataTransfer?.files, event),
    },
    onCreate: ({ editor: current }) => {
      loadFontsFromRichText(JSON.stringify(current.getJSON()))

      if (!initialJson && initialHtml.trim()) {
        onChangeRef.current(JSON.stringify(current.getJSON()))
      }
    },
    onUpdate: ({ editor: current }) => {
      onChangeRef.current(JSON.stringify(current.getJSON()))
    },
  })

  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!current) {
        return null
      }

      const textStyle = current.getAttributes("textStyle") as {
        fontFamily?: string
        fontSize?: string
        color?: string
      }

      return {
        bold: current.isActive("bold"),
        italic: current.isActive("italic"),
        underline: current.isActive("underline"),
        strike: current.isActive("strike"),
        code: current.isActive("code"),
        bulletList: current.isActive("bulletList"),
        orderedList: current.isActive("orderedList"),
        blockquote: current.isActive("blockquote"),
        codeBlock: current.isActive("codeBlock"),
        heading: current.isActive("heading", { level: 1 })
          ? "1"
          : current.isActive("heading", { level: 2 })
            ? "2"
            : current.isActive("heading", { level: 3 })
              ? "3"
              : "p",
        align: current.isActive({ textAlign: "center" })
          ? "center"
          : current.isActive({ textAlign: "right" })
            ? "right"
            : current.isActive({ textAlign: "justify" })
              ? "justify"
              : "left",
        fontFamily: typeof textStyle.fontFamily === "string" ? textStyle.fontFamily : "default",
        fontSize: typeof textStyle.fontSize === "string" ? textStyle.fontSize : "",
        color: typeof textStyle.color === "string" ? textStyle.color : "",
        highlight: current.isActive("highlight"),
        link: current.isActive("link"),
        words: countWords(current.getText()),
        characters: current.getText().length,
        canUndo: current.can().undo(),
        canRedo: current.can().redo(),
      }
    },
  })

  const chain = () => editor?.chain().focus()
  const disabled = !editor
  const youtubePreview = youtubeValue.trim() ? parseYouTubeVideo(youtubeValue) : null

  function openLinkDialog() {
    const href = (editor?.getAttributes("link").href as string | undefined) ?? ""
    setLinkValue(href)
    setLinkOpen(true)
  }

  function saveLink() {
    const url = normalizeUrl(linkValue)

    if (!url) {
      chain()?.extendMarkRange("link").unsetLink().run()
    } else {
      chain()?.extendMarkRange("link").setLink({ href: url }).run()
    }

    setLinkOpen(false)
  }

  function openYoutubeDialog() {
    setYoutubeValue("")
    setYoutubeError(null)
    setYoutubeOpen(true)
  }

  function saveYoutube() {
    const video = parseYouTubeVideo(youtubeValue)

    if (!video) {
      setYoutubeError("Pega un enlace de YouTube, Shorts o youtu.be válido.")
      return
    }

    chain()
      ?.insertContent({
        type: "youtube",
        attrs: { videoId: video.videoId, start: video.startSeconds },
      })
      .run()
    setYoutubeOpen(false)
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-1 border-b border-line bg-surface-2/60 p-2">
          <ToolbarButton
            label="Deshacer"
            disabled={disabled || !state?.canUndo}
            onClick={() => chain()?.undo().run()}
          >
            <Undo2 className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Rehacer"
            disabled={disabled || !state?.canRedo}
            onClick={() => chain()?.redo().run()}
          >
            <Redo2 className="size-4" />
          </ToolbarButton>
          <ToolbarSeparator />

          <Select
            value={state?.heading ?? "p"}
            onValueChange={(value) => {
              if (value === "p") {
                chain()?.setParagraph().run()
              } else {
                chain()
                  ?.toggleHeading({ level: Number(value) as 1 | 2 | 3 })
                  .run()
              }
            }}
          >
            <SelectTrigger className="h-8 w-[130px]" aria-label="Tipo de bloque">
              <SelectValue placeholder="Estilo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="p">Párrafo</SelectItem>
              <SelectItem value="1">Título 1</SelectItem>
              <SelectItem value="2">Título 2</SelectItem>
              <SelectItem value="3">Título 3</SelectItem>
            </SelectContent>
          </Select>

          <FontPicker
            value={state?.fontFamily ?? DEFAULT_FONT_VALUE}
            disabled={disabled}
            onChange={(family) => {
              if (!family) {
                chain()?.unsetFontFamily().run()
              } else {
                chain()?.setFontFamily(family).run()
              }
            }}
          />

          <Select
            value={state?.fontSize || "default"}
            onValueChange={(value) => {
              if (value === "default") {
                chain()?.unsetFontSize().run()
              } else {
                chain()?.setFontSize(value).run()
              }
            }}
          >
            <SelectTrigger className="h-8 w-[100px]" aria-label="Tamaño de fuente">
              <SelectValue placeholder="Tamaño" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Tamaño</SelectItem>
              {FONT_SIZES.map((size) => (
                <SelectItem key={size.value} value={size.value}>
                  {size.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <ToolbarSeparator />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Color del texto"
                title="Color del texto"
                className="relative text-muted-foreground hover:text-ink"
              >
                <Palette className="size-4" />
                <span
                  className="absolute bottom-1 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded-full"
                  style={{ backgroundColor: state?.color || "#111827" }}
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              <DropdownMenuItem onSelect={() => chain()?.unsetColor().run()}>
                Automático
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="grid grid-cols-5 gap-2 p-2">
                {TEXT_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    title={color.label}
                    aria-label={color.label}
                    className="size-7 rounded-md border border-line"
                    style={{ backgroundColor: color.value }}
                    onClick={() => chain()?.setColor(color.value).run()}
                  />
                ))}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  textColorInputRef.current?.click()
                }}
              >
                Color personalizado…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Color de resaltado"
                title="Color de resaltado"
                className="relative text-muted-foreground hover:text-ink"
              >
                <Highlighter className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              <DropdownMenuItem onSelect={() => chain()?.unsetHighlight().run()}>
                Sin resaltado
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="grid grid-cols-3 gap-2 p-2">
                {HIGHLIGHT_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    title={color.label}
                    aria-label={color.label}
                    className="h-7 rounded-md border border-line"
                    style={{ backgroundColor: color.value }}
                    onClick={() => chain()?.toggleHighlight({ color: color.value }).run()}
                  />
                ))}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  highlightInputRef.current?.click()
                }}
              >
                Color personalizado…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <ToolbarSeparator />

          <ToolbarButton
            label="Negrita"
            active={state?.bold}
            disabled={disabled}
            onClick={() => chain()?.toggleBold().run()}
          >
            <Bold className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Cursiva"
            active={state?.italic}
            disabled={disabled}
            onClick={() => chain()?.toggleItalic().run()}
          >
            <Italic className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Subrayado"
            active={state?.underline}
            disabled={disabled}
            onClick={() => chain()?.toggleUnderline().run()}
          >
            <Underline className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Tachado"
            active={state?.strike}
            disabled={disabled}
            onClick={() => chain()?.toggleStrike().run()}
          >
            <Strikethrough className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Código en línea"
            active={state?.code}
            disabled={disabled}
            onClick={() => chain()?.toggleCode().run()}
          >
            <Code className="size-4" />
          </ToolbarButton>

          <ToolbarSeparator />

          <ToolbarButton
            label="Alinear a la izquierda"
            active={state?.align === "left"}
            disabled={disabled}
            onClick={() => chain()?.setTextAlign("left").run()}
          >
            <AlignLeft className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Centrar"
            active={state?.align === "center"}
            disabled={disabled}
            onClick={() => chain()?.setTextAlign("center").run()}
          >
            <AlignCenter className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Alinear a la derecha"
            active={state?.align === "right"}
            disabled={disabled}
            onClick={() => chain()?.setTextAlign("right").run()}
          >
            <AlignRight className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Justificar"
            active={state?.align === "justify"}
            disabled={disabled}
            onClick={() => chain()?.setTextAlign("justify").run()}
          >
            <AlignJustify className="size-4" />
          </ToolbarButton>

          <ToolbarSeparator />

          <ToolbarButton
            label="Lista con viñetas"
            active={state?.bulletList}
            disabled={disabled}
            onClick={() => chain()?.toggleBulletList().run()}
          >
            <List className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Lista numerada"
            active={state?.orderedList}
            disabled={disabled}
            onClick={() => chain()?.toggleOrderedList().run()}
          >
            <ListOrdered className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Cita"
            active={state?.blockquote}
            disabled={disabled}
            onClick={() => chain()?.toggleBlockquote().run()}
          >
            <Quote className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Bloque de código"
            active={state?.codeBlock}
            disabled={disabled}
            onClick={() => chain()?.toggleCodeBlock().run()}
          >
            <Code2 className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Separador horizontal"
            disabled={disabled}
            onClick={() => chain()?.setHorizontalRule().run()}
          >
            <Minus className="size-4" />
          </ToolbarButton>

          <ToolbarSeparator />

          <ToolbarButton
            label="Enlace"
            active={state?.link}
            disabled={disabled}
            onClick={openLinkDialog}
          >
            <Link2 className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Insertar imagen"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Insertar vídeo"
            disabled={disabled}
            onClick={() => videoInputRef.current?.click()}
          >
            <Video className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Insertar vídeo de YouTube"
            disabled={disabled}
            onClick={openYoutubeDialog}
          >
            <SquarePlay className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Limpiar formato"
            disabled={disabled}
            onClick={() => chain()?.unsetAllMarks().clearNodes().run()}
          >
            <Eraser className="size-4" />
          </ToolbarButton>
        </div>

        <div className="editor-scroll overflow-y-auto" style={{ height: editorHeight.height }}>
          <EditorContent editor={editor} />
        </div>

        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Ajustar altura del editor"
          aria-valuemin={MIN_EDITOR_HEIGHT}
          aria-valuemax={getMaxEditorHeight()}
          aria-valuenow={editorHeight.height}
          tabIndex={0}
          title="Arrastra para ajustar la altura · doble clic para restablecer"
          className="flex h-3 touch-none cursor-row-resize items-center justify-center border-t border-line bg-surface-2/60 hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          {...editorHeight.handleProps}
        >
          <span className="h-1 w-10 rounded-full bg-line" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-xs text-muted-foreground">
          <span>
            {state?.words ?? 0} {state?.words === 1 ? "palabra" : "palabras"} ·{" "}
            {state?.characters ?? 0} caracteres
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider">
            Ctrl/Cmd + S para guardar
          </span>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])

          if (files.length > 0) {
            void insertImages(files)
          }

          event.target.value = ""
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/x-m4v,video/webm,video/quicktime,video/x-matroska,video/ogg,video/mp2t"
        aria-label="Archivo de vídeo"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[event.target.files.length - 1]

          if (file) {
            insertVideos([file])
          }

          event.target.value = ""
        }}
      />
      <input
        ref={textColorInputRef}
        type="color"
        aria-label="Color de texto personalizado"
        className="hidden"
        value={state?.color || "#111827"}
        onChange={(event) => chain()?.setColor(event.target.value).run()}
      />
      <input
        ref={highlightInputRef}
        type="color"
        aria-label="Color de resaltado personalizado"
        className="hidden"
        value="#fef08a"
        onChange={(event) => chain()?.toggleHighlight({ color: event.target.value }).run()}
      />

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="border-line bg-surface sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enlace</DialogTitle>
            <DialogDescription>
              Pega la URL. Si la dejas vacía, se quitará el enlace de la selección.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={linkValue}
            onChange={(event) => setLinkValue(event.target.value)}
            placeholder="https://ejemplo.com"
            autoFocus
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                saveLink()
              }
            }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setLinkOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={saveLink}>Guardar enlace</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={youtubeOpen} onOpenChange={setYoutubeOpen}>
        <DialogContent className="border-line bg-surface sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Vídeo de YouTube</DialogTitle>
            <DialogDescription>
              Pega la URL del vídeo. Si incluye un minuto de inicio (por ejemplo <code>?t=996</code>
              ), el vídeo empezará ahí. También puedes pegar el enlace directamente en el editor.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              value={youtubeValue}
              onChange={(event) => {
                setYoutubeValue(event.target.value)
                setYoutubeError(null)
              }}
              placeholder="https://www.youtube.com/watch?v=…"
              aria-invalid={youtubeError ? true : undefined}
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  saveYoutube()
                }
              }}
            />
            {youtubeError ? (
              <p role="alert" className="text-sm text-danger">
                {youtubeError}
              </p>
            ) : null}
            {youtubePreview?.startSeconds ? (
              <p className="text-xs text-muted-foreground">
                Empezará en{" "}
                <span className="font-mono">{formatVideoTime(youtubePreview.startSeconds)}</span> (
                {youtubePreview.startSeconds} s).
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setYoutubeOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={saveYoutube}>Insertar vídeo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
