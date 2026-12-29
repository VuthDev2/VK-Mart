import { useNavigate } from 'react-router-dom';
import { Home, Compass } from 'lucide-react';
import { Button } from '@/components/ui';
import { useI18n } from '@/i18n';

export default function NotFound() {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Compass size={26} />
        </div>
        <p className="text-5xl font-extrabold tracking-tight text-emerald-600">404</p>
        <h1 className="mt-3 text-lg font-bold text-slate-900">{t('Page not found')}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {t('The page you are looking for does not exist or was moved.')}
        </p>
        <div className="mt-6">
          <Button icon={<Home size={16} />} onClick={() => navigate('/')}>{t('Back to dashboard')}</Button>
        </div>
      </div>
    </div>
  );
}
