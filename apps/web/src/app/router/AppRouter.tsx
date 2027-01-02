import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Layout, { routeRoles } from '@/app/layouts/AppLayout';
import { Spinner } from '@/components/ui';

const Login = lazy(() => import('@/features/auth/pages/Login'));
const Dashboard = lazy(() => import('@/features/dashboard/pages/Dashboard'));
const Sales = lazy(() => import('@/features/pos/pages/Sales'));
const CustomerDisplay = lazy(() => import('@/features/pos/pages/CustomerDisplay'));
const SalesHistory = lazy(() => import('@/features/sales/pages/SalesHistory'));
const Products = lazy(() => import('@/features/products/pages/Products'));
const Inventory = lazy(() => import('@/features/inventory/pages/Inventory'));
const Customers = lazy(() => import('@/features/customers/pages/Customers'));
const Coupons = lazy(() => import('@/features/coupons/pages/Coupons'));
const Promotions = lazy(() => import('@/features/promotions/pages/Promotions'));
const Suppliers = lazy(() => import('@/features/suppliers/pages/Suppliers'));
const PurchaseOrders = lazy(() => import('@/features/purchasing/pages/PurchaseOrders'));
const Shifts = lazy(() => import('@/features/shifts/pages/Shifts'));
const Reports = lazy(() => import('@/features/reports/pages/Reports'));
const Settings = lazy(() => import('@/features/settings/pages/Settings'));
const Users = lazy(() => import('@/features/users/pages/Users'));
const AuditLogs = lazy(() => import('@/features/audit/pages/AuditLogs'));
const NotFound = lazy(() => import('@/features/misc/pages/NotFound'));

const PageLoader = () => (
  <div className="flex h-full min-h-[50vh] items-center justify-center"><Spinner /></div>
);

const Protected: React.FC<{ path: string; children: React.ReactNode }> = ({ path, children }) => {
  const { token, user } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  const allowed = routeRoles[path]?.includes(user?.role ?? '');
  if (user && !allowed) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
};

export default function App() {
  const { token } = useAuth();
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={token ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/" element={<Protected path="/"><Dashboard /></Protected>} />
        <Route path="/pos" element={<Protected path="/pos"><Sales /></Protected>} />
        <Route path="/customer-display" element={token ? <CustomerDisplay /> : <Navigate to="/login" replace />} />
        <Route path="/sales-history" element={<Protected path="/sales-history"><SalesHistory /></Protected>} />
        <Route path="/products" element={<Protected path="/products"><Products /></Protected>} />
        <Route path="/inventory" element={<Protected path="/inventory"><Inventory /></Protected>} />
        <Route path="/customers" element={<Protected path="/customers"><Customers /></Protected>} />
        <Route path="/coupons" element={<Protected path="/coupons"><Coupons /></Protected>} />
        <Route path="/promotions" element={<Protected path="/promotions"><Promotions /></Protected>} />
        <Route path="/suppliers" element={<Protected path="/suppliers"><Suppliers /></Protected>} />
        <Route path="/purchasing" element={<Protected path="/purchasing"><PurchaseOrders /></Protected>} />
        <Route path="/shifts" element={<Protected path="/shifts"><Shifts /></Protected>} />
        <Route path="/reports" element={<Protected path="/reports"><Reports /></Protected>} />
        <Route path="/settings" element={<Protected path="/settings"><Settings /></Protected>} />
        <Route path="/users" element={<Protected path="/users"><Users /></Protected>} />
        <Route path="/audit" element={<Protected path="/audit"><AuditLogs /></Protected>} />
        <Route path="*" element={token ? <Layout><NotFound /></Layout> : <NotFound />} />
      </Routes>
    </Suspense>
  );
}
