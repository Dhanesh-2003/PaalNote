import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";

const LandingAuthPage = lazy(() => import("./pages/LandingAuthPage"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const MilkmanDashboard = lazy(() => import("./pages/milkman/MilkmanDashboard"));
const FarmerDashboard = lazy(() => import("./pages/farmer/FarmerDashboard"));

function AppRoutes() {
  const { loading, user } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7]">
        <div className="rounded-2xl bg-white border border-gray-200 px-6 py-4 text-sm font-semibold text-[#145d35]">
          Loading PaalNote...
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7]">
          <p className="text-sm font-medium text-gray-600">Loading page...</p>
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<LandingAuthPage />} />
        <Route
          path="/admin"
          element={user?.role === "ADMIN" ? <Navigate to="/admin/approvals" replace /> : <Navigate to="/" replace />}
        />
        <Route
          path="/admin/:tab"
          element={user?.role === "ADMIN" ? <AdminDashboard /> : <Navigate to="/" replace />}
        />
        <Route
          path="/milkman"
          element={user?.role === "MILKMAN" ? <Navigate to="/milkman/dashboard" replace /> : <Navigate to="/" replace />}
        />
        <Route
          path="/milkman/:tab"
          element={user?.role === "MILKMAN" ? <MilkmanDashboard /> : <Navigate to="/" replace />}
        />
        <Route
          path="/farmer"
          element={user?.role === "FARMER" ? <Navigate to="/farmer/records" replace /> : <Navigate to="/" replace />}
        />
        <Route
          path="/farmer/:tab"
          element={user?.role === "FARMER" ? <FarmerDashboard /> : <Navigate to="/" replace />}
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
