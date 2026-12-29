import { Navigate, Route, Routes } from 'react-router-dom'
import { Guard } from './auth'
import { Admin, AuthorityHome, StaffNav, StaffReport } from './staff'
import { Centers, Donate, Notifications, ProfilePage } from './citizen'
import { Citizen, Forgot, ReportDetail, Reset, SignIn, SignUp, Landing, Legal } from './pages'

export default function App() {
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/terms" element={<Legal name="Terms" />} />
    <Route path="/privacy" element={<Legal name="Privacy" />} />
    <Route path="/signin" element={<SignIn />} />
    <Route path="/signup" element={<SignUp />} />
    <Route path="/forgot-password" element={<Forgot />} />
    <Route path="/reset-password" element={<Reset />} />
    <Route path="/citizen" element={<Guard role="citizen">{p => <Citizen profile={p} />}</Guard>} />
    <Route path="/citizen/reports/:id" element={<Guard role="citizen">{() => <ReportDetail />}</Guard>} />
    <Route path="/citizen/centers" element={<Guard role="citizen">{() => <Centers />}</Guard>} />
    <Route path="/citizen/donate" element={<Guard role="citizen">{() => <Donate />}</Guard>} />
    <Route path="/citizen/notifications" element={<Guard role="citizen">{() => <Notifications />}</Guard>} />
    <Route path="/citizen/profile" element={<Guard role="citizen">{p => <ProfilePage profile={p} />}</Guard>} />
    <Route path="/authority" element={<Guard role="authority">{() => <AuthorityHome />}</Guard>} />
    <Route path="/authority/reports/:id" element={<Guard role="authority">{() => <StaffReport back="/authority" />}</Guard>} />
    <Route path="/authority/notifications" element={<Guard role="authority">{() => <Notifications nav={<StaffNav />} />}</Guard>} />
    <Route path="/admin" element={<Guard role="admin">{() => <Admin />}</Guard>} />
    <Route path="/admin/reports/:id" element={<Guard role="admin">{() => <StaffReport back="/admin" />}</Guard>} />
    <Route path="*" element={<Navigate to="/signin" replace />} />
  </Routes>
}
