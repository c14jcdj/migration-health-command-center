import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { DashboardProvider } from './app/store'
import { AuthProvider, useAuth } from './auth/useAuth'
import { LoginPage } from './ui/LoginPage'
import { Layout } from './ui/Layout'
import { AccountsView } from './ui/AccountsView'
import { AccountPage } from './ui/AccountPage'
import { PlatformPage } from './ui/PlatformPage'
import { DashboardBoundary } from './ui/DashboardBoundary'

function Gate() {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <AuthenticatedApp /> : <LoginPage />
}

function AuthenticatedApp() {
  return (
    <DashboardProvider>
      <DashboardBoundary>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<AccountsView />} />
              <Route path="accounts/:id" element={<AccountPage />} />
              <Route path="platforms" element={<Navigate to="/" replace />} />
              <Route path="platforms/:channel" element={<PlatformPage />} />
              <Route path="*" element={<AccountsView />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DashboardBoundary>
    </DashboardProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
