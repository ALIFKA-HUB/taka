import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/layout/protected-route';

const LandingPage = lazy(() =>
  import('@/pages/landing-page').then(m => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() => import('@/pages/login-page').then(m => ({ default: m.LoginPage })));
const DashboardPage = lazy(() =>
  import('@/pages/dashboard-page').then(m => ({ default: m.DashboardPage }))
);
const SimulatorPage = lazy(() =>
  import('@/pages/simulator-page').then(m => ({ default: m.SimulatorPage }))
);
const RecipesPage = lazy(() =>
  import('@/pages/recipes-page').then(m => ({ default: m.RecipesPage }))
);
const RecipeDetailPage = lazy(() =>
  import('@/pages/recipe-detail-page').then(m => ({ default: m.RecipeDetailPage }))
);
const IngredientsPage = lazy(() =>
  import('@/pages/ingredients-page').then(m => ({ default: m.IngredientsPage }))
);
const LedgerPage = lazy(() => import('@/pages/ledger-page').then(m => ({ default: m.LedgerPage })));
const GuidePage = lazy(() => import('@/pages/guide-page').then(m => ({ default: m.GuidePage })));

function RouteFallback() {
  return (
    <div className="min-h-[100dvh] bg-[var(--background)] p-3 md:p-[14px]">
      <div className="mx-auto max-w-[1380px] rounded-[26px] bg-[var(--muted)] p-6 space-y-4">
        <div className="h-10 w-44 rounded-full fy-skeleton" />
        <div className="h-44 w-full rounded-[20px] fy-skeleton" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-32 rounded-[20px] fy-skeleton" />
          <div className="h-32 rounded-[20px] fy-skeleton" />
          <div className="h-32 rounded-[20px] fy-skeleton" />
        </div>
      </div>
    </div>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/simulator"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <SimulatorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/recipes"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'STAFF']}>
              <RecipesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/recipes/new"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <RecipeDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/recipes/:id"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <RecipeDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ingredients"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <IngredientsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ledger"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <LedgerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guide"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'STAFF']}>
              <GuidePage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
