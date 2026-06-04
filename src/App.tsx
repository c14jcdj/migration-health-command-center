import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { DashboardProvider } from './app/store'
import { AuthProvider, useAuth } from './auth/useAuth'
import { LoginPage } from './ui/LoginPage'
import { Layout } from './ui/Layout'
import { AccountsView } from './ui/AccountsView'
import { AccountPage } from './ui/AccountPage'
import { PlatformsView } from './ui/PlatformsView'
import { PlatformPage } from './ui/PlatformPage'

function Gate() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <LoginPage />
  return (
    <DashboardProvider seed={7} count={48}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<AccountsView />} />
            <Route path="accounts/:id" element={<AccountPage />} />
            <Route path="platforms" element={<PlatformsView />} />
            <Route path="platforms/:channel" element={<PlatformPage />} />
            <Route path="*" element={<AccountsView />} />
          </Route>
        </Routes>
      </BrowserRouter>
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
