import { useState } from "react"
import { View, Text, TouchableOpacity, StyleSheet, useColorScheme, Platform, ScrollView } from "react-native"
import * as Clipboard from "expo-clipboard"
import { useTranslation } from "react-i18next"
import { WIDE_CONTENT_SCROLL_CONFIG } from "../../lib/scroll-config"
import { boundForDisplay, chunkText, MAX_INITIAL_LINES } from "../../lib/text-bounds"

interface Props {
  code: string
  language?: string
}

export function CodeBlock({ code, language }: Props) {
  const isDark = useColorScheme() === "dark"
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const lines = code.split("\n")
  const bounded = lines.length > MAX_INITIAL_LINES || code.length > 2000
  const visibleLines = expanded ? lines : lines.slice(0, MAX_INITIAL_LINES)
  const hasMore = lines.length > MAX_INITIAL_LINES

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <View style={[styles.container, isDark && styles.containerDark]}>
      <View style={[styles.header, isDark && styles.headerDark]}>
        <Text style={[styles.language, isDark && styles.languageDark]}>
          {boundForDisplay(language || "code", 100)}
        </Text>
        <TouchableOpacity onPress={copy} hitSlop={8}>
          <Text style={[styles.copyBtn, isDark && styles.copyBtnDark]}>
            {copied ? t("chat.message.copied") : t("chat.message.copy")}
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView {...WIDE_CONTENT_SCROLL_CONFIG} testID="code-block-scroll" contentContainerStyle={styles.codeScroll}>
        {bounded ? (
          <View>
            {visibleLines.map((line, idx) => (
              <View key={idx} style={styles.codeLine}>
                {chunkText(line).map((chunk, chunkIdx) => (
                  <Text key={chunkIdx} style={[styles.code, isDark && styles.codeDark]} selectable>
                    {chunk.length > 0 ? chunk : " "}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.code, isDark && styles.codeDark]} selectable>
            {code}
          </Text>
        )}
      </ScrollView>
      {bounded && hasMore && !expanded && (
        <TouchableOpacity style={styles.expandBtn} onPress={() => setExpanded(true)} testID="code-block-expand" hitSlop={8}>
          <Text style={[styles.copyBtn, isDark && styles.copyBtnDark]}>
            {t("chat.codeBlock.showAll", { count: lines.length })}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    marginVertical: 8,
    overflow: "hidden",
  },
  containerDark: {
    backgroundColor: "#1a1a1a",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#e8e8e8",
  },
  headerDark: {
    backgroundColor: "#2a2a2a",
  },
  language: {
    fontSize: 11,
    fontWeight: "600",
    color: "#666666",
    textTransform: "uppercase",
  },
  languageDark: {
    color: "#888888",
  },
  copyBtn: {
    fontSize: 11,
    color: "#8b5cf6",
    fontWeight: "600",
  },
  copyBtnDark: {
    color: "#a78bfa",
  },
  codeScroll: {
    padding: 12,
  },
  codeLine: {
    flexDirection: "row",
  },
  expandBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  code: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
    lineHeight: 20,
    color: "#1a1a1a",
  },
  codeDark: {
    color: "#e5e5e5",
  },
})
