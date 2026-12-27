import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/layout/protected-route';
import { DashboardPage } from '@/pages/dashboard-page';
import { GuidePage } from '@/pages/guide-page';
import { IngredientsPage } from '@/pages/ingredients-page';
import { LedgerPage } from '@/pages/ledger-page';
import { LoginPage } from '@/pages/login-page';
import { RecipeDetailPage } from '@/pages/recipe-detail-page';
import { RecipesPage } from '@/pages/recipes-page';
import { SimulatorPage } from '@/pages/simulator-page';

export function AppRouter() {
  return (
    <Routes>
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

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
