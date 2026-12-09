import { Navigate, Route, Routes } from "react-router";

import ProtectedRoute from "../components/auth/ProtectedRoute";
import PublicRoute from "../components/auth/PublicRoute";
import DashboardLayout from "../layouts/DashboardLayout";

// Citizen Pages
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import LoginPage from "../pages/auth/LoginPage";
import OtpLoginPage from "../pages/auth/OtpLoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import ResetPasswordPage from "../pages/auth/ResetPasswordPage";
import ChatPage from "../pages/chat/ChatPage";
import DashboardPage from "../pages/dashboard/DashboardPage";
import DocumentsPage from "../pages/documents/DocumentsPage";
import EligibilityCheckerPage from "../pages/eligibility/EligibilityCheckerPage";
import NotificationsPage from "../pages/notifications/NotificationsPage";
import ProfilePage from "../pages/profile/ProfilePage";
import LandingPage from "../pages/public/LandingPage";
import RecommendedSchemesPage from "../pages/recommended/RecommendedSchemesPage";
import SavedSchemesPage from "../pages/saved/SavedSchemesPage";
import SchemeDetailPage from "../pages/schemes/SchemeDetailPage";
import SchemesPage from "../pages/schemes/SchemesPage";

// Admin Components & Layout
import AdminRoute from "../components/admin/AdminRoute";
import AdminLayout from "../layouts/AdminLayout";

// Admin Pages
import AdminAnalyticsPage from "../pages/admin/AdminAnalyticsPage";
import AdminDashboardPage from "../pages/admin/AdminDashboardPage";
import AdminDocumentsPage from "../pages/admin/AdminDocumentsPage";
import AdminLoginPage from "../pages/admin/AdminLoginPage";
import AdminNotificationsPage from "../pages/admin/AdminNotificationsPage";
import AdminSchemeEditorPage from "../pages/admin/AdminSchemeEditorPage";
import AdminSchemesPage from "../pages/admin/AdminSchemesPage";
import AdminSettingsPage from "../pages/admin/AdminSettingsPage";
import AdminUsersPage from "../pages/admin/AdminUsersPage";

function AppRoutes() {
  return (
    <Routes>
      {/* Public Citizen Landing & Auth */}
      <Route path="/" element={<LandingPage />} />

      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        }
      />

      <Route
        path="/otp-login"
        element={
          <PublicRoute>
            <OtpLoginPage />
          </PublicRoute>
        }
      />

      <Route
        path="/forgot-password"
        element={
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        }
      />

      <Route
        path="/reset-password"
        element={
          <PublicRoute>
            <ResetPasswordPage />
          </PublicRoute>
        }
      />

      {/* Citizen Protected Routes */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/schemes" element={<SchemesPage />} />
        <Route path="/schemes/:schemeId" element={<SchemeDetailPage />} />
        <Route
          path="/recommended-schemes"
          element={<RecommendedSchemesPage />}
        />
        <Route
          path="/eligibility-checker"
          element={<EligibilityCheckerPage />}
        />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/saved-schemes" element={<SavedSchemesPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      {/* Admin Public Route */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

      {/* Admin Protected Routes */}
      <Route
        element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }
      >
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/schemes" element={<AdminSchemesPage />} />
        <Route path="/admin/schemes/new" element={<AdminSchemeEditorPage />} />
        <Route
          path="/admin/schemes/:id/edit"
          element={<AdminSchemeEditorPage />}
        />
        <Route path="/admin/documents" element={<AdminDocumentsPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
        <Route
          path="/admin/notifications"
          element={<AdminNotificationsPage />}
        />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />
      </Route>

      {/* 404 Catch All */}
      <Route
        path="*"
        element={
          <main className="flex min-h-screen items-center justify-center bg-slate-100 px-5">
            <div className="text-center">
              <h1 className="text-6xl font-bold text-blue-700">404</h1>
              <p className="mt-3 text-slate-600">Page not found</p>
            </div>
          </main>
        }
      />
    </Routes>
  );
}

export default AppRoutes;
