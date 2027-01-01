// Pure text-size bounds for surfaces rendering server/model/tool strings into
// a React Native <Text>. Fabric measures every mounted ReactTextView on the
// main thread; one huge string or thousands of lines can block it into an ANR.
// Chunking is lossless (chunkText(t).join("") === t) and Copy still receives
// the raw string, so no content is permanently truncated.

/** Maximum characters carried by one rendered <Text>. */
export const MAX_TEXT_CHARS = 2000

/** Maximum lines (CodeBlock) mounted before the expand affordance. */
export const MAX_INITIAL_LINES = 100

/** Maximum chunks mounted initially on cap-then-expand prose surfaces. */
export const MAX_INITIAL_CHUNKS = 5

const WHITESPACE_LOOKBACK = 256

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff
}

/** Split text into lossless chunks of at most `max` characters. */
export function chunkText(text: string, max: number = MAX_TEXT_CHARS): string[] {
  const cap = max >= 1 ? Math.floor(max) : MAX_TEXT_CHARS
  if (text.length <= cap) return [text]

  const chunks: string[] = []
  let rest = text
  while (rest.length > cap) {
    let cut = cap
    const windowStart = Math.max(0, cap - Math.min(WHITESPACE_LOOKBACK, Math.floor(cap / 2)))
    for (let i = cap - 1; i >= windowStart; i--) {
      if (/\s/.test(rest[i])) {
        cut = i + 1
        break
      }
    }
    if (cut > 1 && cut < rest.length && isHighSurrogate(rest.charCodeAt(cut - 1)) && isLowSurrogate(rest.charCodeAt(cut))) {
      cut -= 1
    }
    if (cut <= 0) cut = cap
    chunks.push(rest.slice(0, cut))
    rest = rest.slice(cut)
  }
  chunks.push(rest)
  return chunks
}

/** Bound the input handed to a `numberOfLines` Text (display only). */
export function boundForDisplay(text: string, max: number = MAX_TEXT_CHARS * 4): string {
  const cap = max >= 1 ? Math.floor(max) : MAX_TEXT_CHARS * 4
  if (text.length <= cap) return text
  let end = cap
  if (end > 1 && isHighSurrogate(text.charCodeAt(end - 1)) && isLowSurrogate(text.charCodeAt(end))) {
    end -= 1
  }
  return text.slice(0, end)
}
