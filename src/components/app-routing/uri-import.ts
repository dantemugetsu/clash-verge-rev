import parseUri from '@/utils/uri-parser'

export interface UriImportError {
  id: number
  uri: string
  message: string
}

export interface UriImportResult {
  proxies: IProxyConfig[]
  errors: UriImportError[]
}

/** Decode a base64 subscription blob to its plaintext; return input unchanged on failure. */
const decodeMaybeBase64 = (text: string): string => {
  const trimmed = text.trim()
  // A share-link list always carries a scheme; if none, it may be base64.
  if (trimmed.includes('://')) return text
  try {
    const decoded = atob(trimmed.replace(/\s/g, ''))
    return decoded.includes('://') ? decoded : text
  } catch {
    return text
  }
}

/** Parse one-or-many proxy share links (vless:// vmess:// ss:// trojan:// hy2:// tuic:// …). */
export function parseUriList(text: string): UriImportResult {
  const decoded = decodeMaybeBase64(text)
  const lines = decoded
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const proxies: IProxyConfig[] = []
  const errors: UriImportError[] = []
  const seen = new Set<string>()

  for (const line of lines) {
    try {
      const proxy = parseUri(line)
      if (!proxy?.name || !proxy?.type) throw new Error('unrecognized node')
      if (seen.has(proxy.name)) continue
      seen.add(proxy.name)
      proxies.push(proxy)
    } catch (err) {
      errors.push({
        id: errors.length,
        uri: line.length > 80 ? `${line.slice(0, 77)}…` : line,
        message: err instanceof Error ? err.message : String(err),
      })
    }
  }

  return { proxies, errors }
}
