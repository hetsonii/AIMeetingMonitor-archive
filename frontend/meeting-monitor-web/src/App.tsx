import { Navigate, Route, Routes } from "react-router-dom";
import Meetings from "./pages/Meetings";
import MeetingDetail from "./pages/MeetingDetail";
import MeetingReport from "./pages/MeetingReport";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import { AuthProvider, RequireAuth } from "./auth/AuthContext";
import { ToastHost } from "./components/Toast";
import ResetPasswordRequest from "./pages/ResetPasswordRequest";
import ResetPasswordConfirm from "./pages/ResetPasswordConfirm";
import Dashboard from "./pages/Dashboard";
import AppLayout from "./layout/AppLayout";
import "./App.css";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPasswordRequest />} />
        <Route path="/reset-password/:token" element={<ResetPasswordConfirm />} />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="meetings" element={<Meetings />} />
          <Route path="meetings/:id" element={<MeetingDetail />} />
          <Route path="meetings/:id/report" element={<MeetingReport />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<div>Not Found</div>} />
        </Route>
      </Routes>
      <ToastHost />
    </AuthProvider>
  );
}
