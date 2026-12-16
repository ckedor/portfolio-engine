import '@fontsource-variable/figtree'
import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/pixelify-sans'
import '@fontsource-variable/source-serif-4'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import './index.css'
import AppLayout from './layout/AppLayout'
import AssetsPage from './pages/assets/AssetsPage'
import CategoriesPage from './pages/categories/CategoriesPage'
import OverviewPage from './pages/overview/OverviewPage'
import ReturnsPage from './pages/returns/ReturnsPage'
import TradesPage from './pages/trades/TradesPage'
import OperationsPage from './pages/operations/OperationsPage'
import WealthPage from './pages/wealth/WealthPage'
import { ThemeRegistry } from './theme'

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } },
})

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <OverviewPage /> },
      { path: '/assets', element: <AssetsPage /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/returns', element: <ReturnsPage /> },
      { path: '/wealth', element: <WealthPage /> },
      { path: '/trades', element: <TradesPage /> },
      { path: '/operations', element: <OperationsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <ThemeRegistry>
        <RouterProvider router={router} />
      </ThemeRegistry>
    </QueryClientProvider>
  </StrictMode>
)
