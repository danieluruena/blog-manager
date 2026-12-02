import type { CoverPosition } from "@shared/types"
import { ImagePlus } from "lucide-react"

type ArticlePreviewProps = {
  variant: "horizontal" | "vertical"
  title: string
  description: string
  coverImage: string | null
  coverPosition: CoverPosition
}

function PreviewCover({
  coverImage,
  coverPosition,
}: {
  coverImage: string | null
  coverPosition: CoverPosition
}) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-md border border-line bg-surface-2">
      {coverImage ? (
        <img
          src={coverImage}
          alt=""
          className="size-full object-cover"
          style={{ objectPosition: `${coverPosition.x}% ${coverPosition.y}%` }}
        />
      ) : (
        <div className="flex size-full items-center justify-center text-muted-foreground">
          <ImagePlus className="size-3.5 sm:size-4" />
        </div>
      )}
    </div>
  )
}

export function ArticlePreview({
  variant,
  title,
  description,
  coverImage,
  coverPosition,
}: ArticlePreviewProps) {
  const safeTitle = title.trim() || "Título del artículo"
  const safeDescription = description.trim() || "Descripción breve del artículo."

  if (variant === "horizontal") {
    return (
      <div className="rounded-lg border border-line bg-surface-2/40 p-2 sm:p-3">
        <div className="flex gap-2 sm:gap-3">
          <div className="shrink-0 w-[clamp(6rem,14vw,20rem)]">
            <PreviewCover coverImage={coverImage} coverPosition={coverPosition} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-xs leading-tight font-medium text-ink sm:text-base min-[2000px]:text-lg">
              {safeTitle}
            </p>
            <p className="mt-0.5 line-clamp-3 text-[11px] leading-snug text-muted-foreground sm:mt-1 sm:text-sm">
              {safeDescription}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-line bg-surface-2/40 p-2 sm:p-3">
      <PreviewCover coverImage={coverImage} coverPosition={coverPosition} />
      <p className="mt-1.5 line-clamp-2 text-[11px] leading-tight font-medium text-ink sm:mt-2 sm:text-sm">
        {safeTitle}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground sm:mt-1 sm:text-xs">
        {safeDescription}
      </p>
    </div>
  )
}
