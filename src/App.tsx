import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { DashboardProvider } from './app/store'
import { WorkflowProvider } from './app/workflow'
import { AuthProvider, useAuth } from './auth/useAuth'
import { LoginPage } from './ui/LoginPage'
import { Layout } from './ui/Layout'
import { DashboardHome } from './ui/DashboardHome'
import { RetailerPage } from './ui/RetailerPage'

function Gate() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <LoginPage />
  return (
    <DashboardProvider seed={7} count={48}>
      <WorkflowProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardHome />} />
              <Route path="retailers/:id" element={<RetailerPage />} />
              <Route path="*" element={<DashboardHome />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </WorkflowProvider>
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
