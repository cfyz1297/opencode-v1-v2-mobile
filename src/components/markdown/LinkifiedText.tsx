import { Text, type StyleProp, type TextStyle } from "react-native"
import type { ReactNode } from "react"
import { splitTextWithUrls } from "../../lib/linkify"
import { chunkText, MAX_TEXT_CHARS } from "../../lib/text-bounds"
import { openLink } from "./open-link"
import { LINK_COLOR } from "./link-color"
import i18n from "../../lib/i18n/config"

interface Props {
  text: string
  style?: StyleProp<TextStyle>
  selectable?: boolean
  isDark?: boolean
}

// Plain-text surfaces (user messages) have no markdown pass, so a bare URL in
// them used to be inert (upstream #284). Same link treatment as Markdown.
//
// selectable is dropped when the text holds a link: on Android a selectable
// Text handles the touch itself and the nested link never opens. Text without
// links keeps selection, which is the common case.
export function LinkifiedText({ text, style, selectable, isDark }: Props) {
  const segments = splitTextWithUrls(text)
  if (!segments.some((segment) => segment.url)) {
    if (text.length > MAX_TEXT_CHARS) {
      return chunkText(text).map((chunk, index) => (
        <Text key={index} style={style} selectable={selectable}>
          {chunk}
        </Text>
      ))
    }
    return (
      <Text style={style} selectable={selectable}>
        {text}
      </Text>
    )
  }
  // Split large linked text into bounded sibling Text bins so one long prompt
  // does not turn into one giant Android measure. Links keep their press.
  const leaves: Array<{ node: ReactNode; length: number }> = []
  segments.forEach((segment, index) => {
    if (!segment.url) {
      chunkText(segment.text).forEach((chunk, chunkIndex) => {
        leaves.push({ node: <Text key={`t-${index}-${chunkIndex}`}>{chunk}</Text>, length: chunk.length })
      })
      return
    }
    const url = segment.url
    leaves.push({
      node: (
        <Text
          key={`l-${index}`}
          style={{ color: isDark ? LINK_COLOR.dark : LINK_COLOR.light }}
          accessibilityRole="link"
          accessibilityHint={i18n.t("chat.link.hint")}
          onPress={() => openLink(url)}
        >
          {segment.text}
        </Text>
      ),
      length: segment.text.length,
    })
  })
  const bins: ReactNode[][] = []
  let bin: ReactNode[] = []
  let binLength = 0
  for (const leaf of leaves) {
    if (binLength > 0 && binLength + leaf.length > MAX_TEXT_CHARS) {
      bins.push(bin)
      bin = []
      binLength = 0
    }
    bin.push(leaf.node)
    binLength += leaf.length
  }
  if (bin.length > 0) bins.push(bin)
  if (bins.length === 1) {
    return <Text style={style}>{bins[0]}</Text>
  }
  return bins.map((children, index) => (
    <Text key={index} style={style}>
      {children}
    </Text>
  ))
}
