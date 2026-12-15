import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { AuthProvider, useAuth } from "./lib/auth-context";
import { ThemeProvider } from "./lib/theme-context";
import Layout from "./components/Layout";
import ErrorBoundary from "./components/ErrorBoundary";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Stores from "./pages/Stores";
import StoreDetail from "./pages/StoreDetail";
import SiteEditor from "./pages/SiteEditor";
import BulkSiteEditor from "./pages/BulkSiteEditor";
import MapView from "./pages/MapView";
import GanttChart from "./pages/GanttChart";
import Analytics from "./pages/Analytics";
import Editing from "./pages/Editing";
import ChangePassword from "./pages/ChangePassword";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

function ProtectedRoute({
  children,
  allowForcedChange = false,
}: {
  children: React.ReactNode;
  allowForcedChange?: boolean;
}) {
  const { user, token } = useAuth();

  // Still loading
  if (token && user === undefined) {
    return (
      <div className="min-h-dvh flex items-center justify-center" style={{ position: "relative", zIndex: 1 }}>
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-gray-600">Loading session...</p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!token || user === null) {
    return <Navigate to="/login" replace />;
  }

  // Temporary password: nothing else is reachable until it is replaced.
  if (user?.mustChangePassword && !allowForcedChange) {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { user, token } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={
          token && user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Login />
          )
        }
      />

      <Route
        path="/change-password"
        element={
          <ProtectedRoute allowForcedChange>
            <ChangePassword />
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="stores" element={<Stores />} />
        <Route path="stores/bulk-edit" element={<BulkSiteEditor />} />
        <Route path="stores/new" element={<SiteEditor />} />
        <Route path="stores/:storeId/edit" element={<SiteEditor />} />
        <Route path="stores/:storeId" element={<StoreDetail />} />
        <Route path="map" element={<MapView />} />
        <Route path="gantt" element={<GanttChart />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="editing" element={<Editing />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ConvexProvider client={convex}>
        <AuthProvider>
          <HashRouter>
            <ErrorBoundary>
              <AppRoutes />
            </ErrorBoundary>
          </HashRouter>
        </AuthProvider>
      </ConvexProvider>
    </ThemeProvider>
  );
}
