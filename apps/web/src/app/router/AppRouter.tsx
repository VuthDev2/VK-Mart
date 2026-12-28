import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Layout, { routeRoles } from '@/app/layouts/AppLayout';
import Login from '@/features/auth/pages/Login';
import Dashboard from '@/features/dashboard/pages/Dashboard';
import Sales from '@/features/pos/pages/Sales';
import SalesHistory from '@/features/sales/pages/SalesHistory';
import Products from '@/features/products/pages/Products';
import Inventory from '@/features/inventory/pages/Inventory';
import Customers from '@/features/customers/pages/Customers';
import Suppliers from '@/features/suppliers/pages/Suppliers';
import PurchaseOrders from '@/features/purchasing/pages/PurchaseOrders';
import Shifts from '@/features/shifts/pages/Shifts';
import Reports from '@/features/reports/pages/Reports';
import Settings from '@/features/settings/pages/Settings';
import Users from '@/features/users/pages/Users';
import AuditLogs from '@/features/audit/pages/AuditLogs';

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
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/" /> : <Login />} />
      <Route path="/" element={<Protected path="/"><Dashboard /></Protected>} />
      <Route path="/pos" element={<Protected path="/pos"><Sales /></Protected>} />
      <Route path="/sales-history" element={<Protected path="/sales-history"><SalesHistory /></Protected>} />
      <Route path="/products" element={<Protected path="/products"><Products /></Protected>} />
      <Route path="/inventory" element={<Protected path="/inventory"><Inventory /></Protected>} />
      <Route path="/customers" element={<Protected path="/customers"><Customers /></Protected>} />
      <Route path="/suppliers" element={<Protected path="/suppliers"><Suppliers /></Protected>} />
      <Route path="/purchasing" element={<Protected path="/purchasing"><PurchaseOrders /></Protected>} />
      <Route path="/shifts" element={<Protected path="/shifts"><Shifts /></Protected>} />
      <Route path="/reports" element={<Protected path="/reports"><Reports /></Protected>} />
      <Route path="/settings" element={<Protected path="/settings"><Settings /></Protected>} />
      <Route path="/users" element={<Protected path="/users"><Users /></Protected>} />
      <Route path="/audit" element={<Protected path="/audit"><AuditLogs /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
