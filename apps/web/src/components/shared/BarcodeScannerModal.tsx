import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Button, ErrorBanner, Modal } from '@/components/ui';
import { useI18n } from '@/i18n';

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

export function BarcodeScannerModal({
  onDetected,
  onClose,
}: {
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let raf = 0;

    async function start() {
      const Detector = (window as unknown as { BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      if (!Detector) {
        setError(t('Camera barcode scanning requires a browser with BarcodeDetector support (Chrome, Edge, or Android). Use a USB scanner instead.'));
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(t('Camera access is not available in this browser context.'));
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setActive(true);
        const detector = new Detector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
        });

        const tick = async () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2) {
            try {
              const hits = await detector.detect(v);
              const code = hits.find((h) => h.rawValue)?.rawValue?.trim();
              if (code) {
                onDetected(code);
                onClose();
                return;
              }
            } catch {
              // Ignore transient frame decode errors
            }
          }
          raf = requestAnimationFrame(() => void tick());
        };
        raf = requestAnimationFrame(() => void tick());
      } catch (e: any) {
        setError(e?.message || t('Unable to access camera. Check browser permissions.'));
      }
    }

    void start();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [onClose, onDetected, t]);

  return (
    <Modal
      title={<span className="flex items-center gap-2"><Camera size={18} className="text-emerald-600" /> {t('Scan Barcode with Camera')}</span>}
      onClose={onClose}
      width="max-w-md"
      footer={<Button variant="secondary" icon={<X size={15} />} onClick={onClose}>{t('Close')}</Button>}
    >
      {error ? (
        <ErrorBanner message={error} />
      ) : (
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950">
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-28 w-64 rounded-xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
            </div>
          </div>
          <p className="text-center text-xs text-slate-500">
            {active ? t('Point the camera at a product barcode.') : t('Starting camera...')}
          </p>
        </div>
      )}
    </Modal>
  );
}
