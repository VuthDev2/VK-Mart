import React, { useState } from 'react';
import api from '@/services/api';
import { Button, ErrorBanner, Field, Modal } from '@/components/ui';
import { errMsg } from '@/lib/format';
import { ShieldCheck } from 'lucide-react';

export function ManagerPinModal({
  open,
  title = 'Manager Override Required',
  description = 'Enter a Manager or Owner PIN to authorize this action.',
  onClose,
  onVerified,
}: {
  open: boolean;
  title?: string;
  description?: string;
  onClose: () => void;
  onVerified: (result: { pin: string; managerId: number; name: string; role: string }) => void;
}) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(pin)) {
      setError('PIN must be 4 to 8 digits.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/verify-pin', { pin });
      onVerified({ pin, ...res.data });
      setPin('');
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <Modal onClose={onClose} title={title} width="max-w-sm">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <span>{description}</span>
        </div>
        <ErrorBanner message={error} />
        <Field label="Manager / Owner PIN">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            className="input text-center text-lg font-mono tracking-widest"
            placeholder="••••"
            maxLength={8}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={loading}>{loading ? 'Verifying...' : 'Authorize'}</Button>
        </div>
      </form>
    </Modal>
  );
}
