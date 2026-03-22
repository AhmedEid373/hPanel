import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { UsersPage } from './pages/UsersPage'
import { ProfilePage } from './pages/ProfilePage'
import { MailPage } from './pages/MailPage'
import { FilesPage } from './pages/FilesPage'
import { TerminalPage } from './pages/TerminalPage'
import { StatsPage } from './pages/StatsPage'
import { SoftwarePage } from './pages/SoftwarePage'
import { SecurityPage } from './pages/SecurityPage'
import { GamePage } from './pages/GamePage'
import { GameServerPage } from './pages/GameServerPage'
import { DnsPage } from './pages/DnsPage'
import { SettingsPage } from './pages/SettingsPage'
import { WebsitesPage } from './pages/WebsitesPage'
import { useThemeApply } from './hooks/useThemeApply'
import { AppShell } from './components/layout/AppShell'
import { ProtectedRoute, AdminRoute } from './components/common/ProtectedRoute'
import { AuthInitializer } from './components/common/AuthInitializer'

function ThemedApp() {
  useThemeApply()
  return (
    <BrowserRouter>
      <AuthInitializer>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="stats" element={<AdminRoute><StatsPage /></AdminRoute>} />
          <Route path="files" element={<AdminRoute><FilesPage /></AdminRoute>} />
          <Route path="terminal" element={<AdminRoute><TerminalPage /></AdminRoute>} />
          <Route path="software" element={<AdminRoute><SoftwarePage /></AdminRoute>} />
          <Route path="security" element={<AdminRoute><SecurityPage /></AdminRoute>} />
          <Route path="mail" element={<AdminRoute><MailPage /></AdminRoute>} />
          <Route path="dns" element={<AdminRoute><DnsPage /></AdminRoute>} />
          <Route path="game" element={<AdminRoute><GamePage /></AdminRoute>} />
          <Route path="game/:id" element={<AdminRoute><GameServerPage /></AdminRoute>} />
          <Route
            path="users"
            element={
              <AdminRoute>
                <UsersPage />
              </AdminRoute>
            }
          />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="websites" element={<AdminRoute><WebsitesPage /></AdminRoute>} />
          <Route path="settings" element={<AdminRoute><SettingsPage /></AdminRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </AuthInitializer>
    </BrowserRouter>
  )
}

export default function App() {
  return <ThemedApp />
}
