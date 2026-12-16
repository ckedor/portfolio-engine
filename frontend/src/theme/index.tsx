import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext } from './theme-choice'
import { DEFAULT_THEME_ID, getThemeById } from './themes'

/** The chosen theme is kept in this browser. */
const THEME_KEY = 'theme'

export function ThemeRegistry({ children }: { children: ReactNode }) {
  const [themeId, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY)
    return saved && getThemeById(saved) ? saved : DEFAULT_THEME_ID
  })
  useEffect(() => localStorage.setItem(THEME_KEY, themeId), [themeId])

  const choice = useMemo(() => ({ themeId, setTheme }), [themeId])

  return (
    <ThemeContext.Provider value={choice}>
      <ThemeProvider theme={getThemeById(themeId)!.theme}>
        <CssBaseline enableColorScheme />
        <LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider>
      </ThemeProvider>
    </ThemeContext.Provider>
  )
}
