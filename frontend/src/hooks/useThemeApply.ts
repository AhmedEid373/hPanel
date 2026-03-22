import { useEffect } from 'react'
import { useThemeStore, THEMES, applyTheme } from '../store/themeStore'

export function useThemeApply() {
  const { themeId, font, radius, compact, animations } = useThemeStore()

  useEffect(() => {
    const theme = THEMES.find(t => t.id === themeId) ?? THEMES[0]
    applyTheme(theme, font, radius, compact, animations)
  }, [themeId, font, radius, compact, animations])
}
