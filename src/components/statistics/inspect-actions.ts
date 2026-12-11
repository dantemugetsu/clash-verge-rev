import { readFile } from '@tauri-apps/plugin-fs'
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener'

export const copyText = (text: string) => navigator.clipboard?.writeText(text)

export const openExternal = (url: string) => openUrl(url)

export const googleSearch = (q: string) =>
  openUrl(`https://www.google.com/search?q=${encodeURIComponent(q)}`)

/** VirusTotal GUI for a domain. */
export const openVtDomain = (host: string) =>
  openUrl(`https://www.virustotal.com/gui/domain/${encodeURIComponent(host)}`)

/** VirusTotal GUI for a file hash. */
export const openVtFile = (hash: string) =>
  openUrl(`https://www.virustotal.com/gui/file/${hash}`)

/** Reveal a file/folder in the OS file manager. */
export const revealPath = (path: string) => revealItemInDir(path)

/** SHA-256 of a file on disk (may fail if the path is unreadable / out of scope). */
export const sha256File = async (path: string): Promise<string> => {
  const bytes = await readFile(path)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
