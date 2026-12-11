// ── Terminal Dark (Pro Utility) ────────────────────────────────────────────
// A focused operations-console look: deep navy-black background, hairline
// borders, a single "live/connected" green accent, Inter + JetBrains Mono.
const MONO =
  '"JetBrains Mono", "Cascadia Mono", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace'
const SANS =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Roboto, "Helvetica Neue", Arial, sans-serif'

// default theme setting (light)
export const defaultTheme = {
  primary_color: '#16A34A',
  secondary_color: '#0F766E',
  primary_text: '#0B1220',
  secondary_text: '#475569',
  info_color: '#2563EB',
  error_color: '#DC2626',
  warning_color: '#B45309',
  success_color: '#059669',
  background_color: '#F8FAFC',
  font_family: SANS,
}

// dark mode — Terminal Dark
export const defaultDarkTheme = {
  ...defaultTheme,
  primary_color: '#22C55E',
  secondary_color: '#2DD4BF',
  primary_text: '#F8FAFC',
  secondary_text: '#94A3B8',
  info_color: '#38BDF8',
  error_color: '#F87171',
  warning_color: '#FBBF24',
  success_color: '#22C55E',
  background_color: '#0B1220',
  font_family: SANS,
}

// Extended Terminal Dark surfaces (not part of the legacy theme-setting shape).
export const terminalDark = {
  bg: '#0B1220',
  surface: '#0F1A2E',
  surfaceAlt: '#111C33',
  border: '#1E293B',
  borderStrong: '#334155',
  accent: '#22C55E',
  accentDim: 'rgba(34,197,94,0.14)',
  text: '#F8FAFC',
  muted: '#94A3B8',
  mono: MONO,
}
