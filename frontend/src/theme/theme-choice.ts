import { createContext, useContext } from 'react'
import { DEFAULT_THEME_ID } from './themes'

/* The theme in use. It lives outside `index.tsx` because Vite's Fast Refresh
 * only works in files that export nothing but components. */

export interface ThemeContextValue {
  themeId: string
  setTheme: (id: string) => void
}

export const ThemeContext = createContext<ThemeContextValue>({
  themeId: DEFAULT_THEME_ID,
  setTheme: () => {},
})

export const useThemeChoice = () => useContext(ThemeContext)
