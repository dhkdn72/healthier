export type PostMeta = { photo?: string; caption: string; tagsText: string }

export const emptyMeta: PostMeta = { photo: undefined, caption: '', tagsText: '' }

/** "#오운완 가슴, 벤치" → ['오운완', '가슴', '벤치'] */
export function parseTags(text: string): string[] {
  const tags = text
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').trim())
    .filter(Boolean)
  return [...new Set(tags)].slice(0, 10)
}
