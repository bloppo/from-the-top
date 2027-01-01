import { createElement, lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import App from './App.tsx'
import NotFound from './NotFound.tsx'
import Page2 from './Page2.tsx'
import Page3Route from './Page3Route.tsx'
import Page4 from './Page4.tsx'
import Page5 from './Page5.tsx'
import Page6 from './Page6.tsx'
import Page7 from './Page7.tsx'
import Page8 from './Page8.tsx'
import Page9 from './Page9.tsx'
import Login from './Login.tsx'
import AuthProvider from './AuthProvider.tsx'
import ProtectedRoutes, { PermissionRoute } from './ProtectedRoutes.tsx'
import AccessControl from './AccessControl.tsx'
import { pages, type Page } from './permissions'

const sculpturePage = lazy(() => import('./Page10'))

const screens = {
  '/': <Page3Route />,
  '/page2': <Page2 />,
  '/page3': <Page3Route />,
  '/page4': <Page4 />,
  '/page5': <Page5 />,
  '/page6': <Page6 />,
  '/page7': <Page7 />,
  '/page8': <Page8 />,
  '/page9': <Page9 />,
  '/page10': <Suspense fallback={<p role="status">Loading sculpture…</p>}>{createElement(sculpturePage)}</Suspense>,
  '/access-control': <AccessControl />,
} satisfies Record<Page['path'], React.ReactElement>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoutes />}>
            {pages.map((page) => (
              <Route
                key={page.path}
                path={page.path}
                element={<PermissionRoute page={page}>{screens[page.path]}</PermissionRoute>}
              />
            ))}
            <Route path="/starter" element={<App />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
