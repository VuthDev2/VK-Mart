import { useAuth } from '@/contexts/AuthContext';
import ManagerHome from '../components/ManagerHome';
import CashierHome from '../components/CashierHome';

export default function Dashboard() {
  const { user } = useAuth();
  return user?.role === 'CASHIER' ? <CashierHome /> : <ManagerHome />;
}
