import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";

const LandingAuthPage = lazy(() => import("./pages/LandingAuthPage"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const MilkmanDashboard = lazy(() => import("./pages/milkman/MilkmanDashboard"));
const FarmerDashboard = lazy(() => import("./pages/farmer/FarmerDashboard"));


function AppRoutes() {
  const {
    loading,
    user,
    backendReady,
    backendError,
    refreshSession,
  } = useAuth();

  // 1. Initial loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7]">
        <div className="rounded-2xl bg-white border border-gray-200 px-6 py-4 text-sm font-semibold text-[#145d35]">
          Loading PaalNote...
        </div>
      </div>
    );
  }

  // 2. Backend wake-up handling
  if (!backendReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7]">
        <div className="bg-white rounded-2xl border p-8 text-center max-w-md">
          <h2 className="text-xl font-bold text-[#145d35]">
            PaalNote Server
          </h2>

          <p className="text-gray-600 mt-3">
            {backendError ||
              "Waking up PaalNote server. Please wait..."}
          </p>

          {backendError && (
            <button
              onClick={refreshSession}
              className="mt-5 px-6 py-3 rounded-lg bg-[#145d35] text-white"
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    );
  }

  // 3. Application routes
  return (
    <Suspense fallback={<div>Loading page...</div>}>
      <Routes>
        <Route path="/" element={<LandingAuthPage />} />

        <Route
          path="/admin"
          element={
            user?.role === "ADMIN"
              ? <Navigate to="/admin/approvals" replace />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/:tab"
          element={
            user?.role === "ADMIN"
              ? <AdminDashboard />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/milkman"
          element={
            user?.role === "MILKMAN"
              ? <Navigate to="/milkman/dashboard" replace />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/milkman/:tab"
          element={
            user?.role === "MILKMAN"
              ? <MilkmanDashboard />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/farmer"
          element={
            user?.role === "FARMER"
              ? <Navigate to="/farmer/records" replace />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/farmer/:tab"
          element={
            user?.role === "FARMER"
              ? <FarmerDashboard />
              : <Navigate to="/" replace />
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}


export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
