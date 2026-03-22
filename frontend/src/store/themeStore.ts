import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeId =
  | 'obsidian'
  | 'midnight'
  | 'forest'
  | 'amethyst'
  | 'crimson'
  | 'ocean'
  | 'amber'
  | 'moonstone'
  | 'rose'
  | 'cyber'

export type FontId = 'system' | 'mono' | 'rounded'
export type RadiusId = 'sharp' | 'normal' | 'round'

export interface ThemeDef {
  id: ThemeId
  name: string
  bg: string
  surface: string
  border: string
  accent: string
  accentText: string
  accentHover: string
  special?: 'cyber'
}

export const THEMES: ThemeDef[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    bg: '#111111',
    surface: '#191919',
    border: '#2e2e2e',
    accent: '#ede9e3',
    accentText: '#111111',
    accentHover: '#f5f2ee',
  },
  {
    id: 'cyber',
    name: 'Cyber',
    bg: '#020c0c',
    surface: '#041414',
    border: '#0d3535',
    accent: '#00ffe5',
    accentText: '#020c0c',
    accentHover: '#5ffff0',
    special: 'cyber',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    bg: '#090e1a',
    surface: '#111827',
    border: '#1f2f47',
    accent: '#60a5fa',
    accentText: '#090e1a',
    accentHover: '#93c5fd',
  },
  {
    id: 'forest',
    name: 'Forest',
    bg: '#0a150a',
    surface: '#111e11',
    border: '#1a3320',
    accent: '#4ade80',
    accentText: '#0a150a',
    accentHover: '#86efac',
  },
  {
    id: 'amethyst',
    name: 'Amethyst',
    bg: '#0f0a1a',
    surface: '#181026',
    border: '#2d1f4a',
    accent: '#c084fc',
    accentText: '#0f0a1a',
    accentHover: '#d8b4fe',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    bg: '#120909',
    surface: '#1c1010',
    border: '#3a1515',
    accent: '#f87171',
    accentText: '#120909',
    accentHover: '#fca5a5',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    bg: '#060f14',
    surface: '#0e1e26',
    border: '#153347',
    accent: '#22d3ee',
    accentText: '#060f14',
    accentHover: '#67e8f9',
  },
  {
    id: 'amber',
    name: 'Amber',
    bg: '#12100a',
    surface: '#1c1a10',
    border: '#332e12',
    accent: '#fbbf24',
    accentText: '#12100a',
    accentHover: '#fcd34d',
  },
  {
    id: 'moonstone',
    name: 'Moonstone',
    bg: '#0e1117',
    surface: '#161c27',
    border: '#253042',
    accent: '#94a3b8',
    accentText: '#0e1117',
    accentHover: '#cbd5e1',
  },
  {
    id: 'rose',
    name: 'Rose',
    bg: '#130a10',
    surface: '#1e1018',
    border: '#3d1a30',
    accent: '#fb7185',
    accentText: '#130a10',
    accentHover: '#fda4af',
  },
]

interface ThemeState {
  themeId: ThemeId
  font: FontId
  radius: RadiusId
  compact: boolean
  animations: boolean
  sidebarCollapsed: boolean
  setTheme: (id: ThemeId) => void
  setFont: (f: FontId) => void
  setRadius: (r: RadiusId) => void
  setCompact: (v: boolean) => void
  setAnimations: (v: boolean) => void
  setSidebarCollapsed: (v: boolean) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: 'obsidian',
      font: 'system',
      radius: 'normal',
      compact: false,
      animations: true,
      sidebarCollapsed: false,
      setTheme: (themeId) => set({ themeId }),
      setFont: (font) => set({ font }),
      setRadius: (radius) => set({ radius }),
      setCompact: (compact) => set({ compact }),
      setAnimations: (animations) => set({ animations }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
    }),
    { name: 'hpanel-ui' }
  )
)

export function applyTheme(t: ThemeDef, font: FontId, radius: RadiusId, compact: boolean, animations: boolean) {
  const root = document.documentElement
  root.style.setProperty('--t-bg', t.bg)
  root.style.setProperty('--t-surface', t.surface)
  root.style.setProperty('--t-border', t.border)
  root.style.setProperty('--t-accent', t.accent)
  root.style.setProperty('--t-accent-text', t.accentText)
  root.style.setProperty('--t-accent-hover', t.accentHover)
  root.style.setProperty('--t-surface2', blendDarker(t.surface, 0.4))
  root.style.setProperty('--t-surface3', blendDarker(t.surface, 0.7))

  // Cyber glow values
  if (t.special === 'cyber') {
    root.style.setProperty('--t-glow', `0 0 16px ${t.accent}40, 0 0 40px ${t.accent}15`)
    root.style.setProperty('--t-glow-sm', `0 0 8px ${t.accent}50`)
    root.setAttribute('data-special', 'cyber')
  } else {
    root.style.setProperty('--t-glow', 'none')
    root.style.setProperty('--t-glow-sm', 'none')
    root.removeAttribute('data-special')
  }

  root.setAttribute('data-font', font)
  root.setAttribute('data-radius', radius)
  root.classList.toggle('compact', compact)
  root.classList.toggle('no-anim', !animations)
}

function blendDarker(hex: string, factor: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const dr = Math.round(r * (1 - factor * 0.3))
  const dg = Math.round(g * (1 - factor * 0.3))
  const db = Math.round(b * (1 - factor * 0.3))
  return `#${dr.toString(16).padStart(2, '0')}${dg.toString(16).padStart(2, '0')}${db.toString(16).padStart(2, '0')}`
}
