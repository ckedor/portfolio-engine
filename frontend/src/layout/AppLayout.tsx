import ThemeCarousel from '@/components/theme-carousel/ThemeCarousel'
import {
  AppIconButton,
  AppNavRail,
  AppPageShell,
  AppTopbar,
  useAppTheme,
  useViewportMatches,
} from '@/components/ui'
import { useThemeChoice } from '@/theme/theme-choice'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined'
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined'
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import TokenOutlinedIcon from '@mui/icons-material/TokenOutlined'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import TuneIcon from '@mui/icons-material/Tune'
import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

const PAGES = [
  { id: '/', label: 'Overview', icon: <DashboardOutlinedIcon /> },
  { id: '/assets', label: 'Assets', icon: <TokenOutlinedIcon /> },
  { id: '/categories', label: 'Categories', icon: <CategoryOutlinedIcon /> },
  { id: '/returns', label: 'Returns', icon: <TrendingUpIcon /> },
  { id: '/wealth', label: 'Wealth', icon: <AccountBalanceOutlinedIcon /> },
  { id: '/trades', label: 'Trades', icon: <SwapHorizIcon /> },
  { id: '/operations', label: 'Operations', icon: <TuneIcon /> },
]

export default function AppLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { themeId, setTheme } = useThemeChoice()
  const theme = useAppTheme()
  const isMobile = useViewportMatches(theme.breakpoints.down('md'))
  const [collapsed, setCollapsed] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)

  return (
    <>
      <AppPageShell
        topbar={
          <AppTopbar
            layout="centered"
            overRail={!isMobile && !collapsed}
            navLabel="Pages"
            brand={{ label: 'Folio', href: '/', onClick: () => navigate('/') }}
            /* The rail has the pages; on a narrow screen there is no rail. */
            sections={isMobile ? PAGES.map((page) => ({ ...page, href: page.id })) : []}
            selectedSectionId={pathname}
            onSelectSection={navigate}
            menuButton={
              isMobile
                ? undefined
                : {
                    label: collapsed ? 'Expand menu' : 'Collapse menu',
                    icon: collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />,
                    onClick: () => setCollapsed(!collapsed),
                  }
            }
          >
            <AppIconButton label="Themes" tooltip tone="inherit" onClick={() => setThemeOpen(true)}>
              <PaletteOutlinedIcon />
            </AppIconButton>
          </AppTopbar>
        }
        sidebar={
          isMobile ? undefined : (
            <AppNavRail
              navLabel="Pages"
              collapsed={collapsed}
              groups={[
                {
                  title: 'Portfolio',
                  items: PAGES.map((page) => ({
                    ...page,
                    href: page.id,
                    active: page.id === pathname,
                  })),
                },
              ]}
              onSelect={navigate}
            />
          )
        }
      >
        <Outlet />
      </AppPageShell>
      <ThemeCarousel
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        chosenId={themeId}
        onChoose={setTheme}
      />
    </>
  )
}
