import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import App from './App.tsx'
import NotFound from './NotFound.tsx'
import Page2 from './Page2.tsx'
import Page3Route from './Page3Route.tsx'
import Login from './Login.tsx'
import AuthProvider from './AuthProvider.tsx'
import ProtectedRoutes from './ProtectedRoutes.tsx'
import AccessControl from './AccessControl.tsx'
import UserOnlyRoute from './UserOnlyRoute.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/page2" element={<Page2 />} />
            <Route element={<UserOnlyRoute />}>
              <Route path="/" element={<Page3Route />} />
              <Route path="/page3" element={<Page3Route />} />
            </Route>
            <Route path="/access-control" element={<AccessControl />} />
            <Route path="/starter" element={<App />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
