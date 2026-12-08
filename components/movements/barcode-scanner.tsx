'use client';

import * as React from 'react';
import { X } from 'lucide-react';

interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike { detect(source: CanvasImageSource): Promise<DetectedBarcode[]> }
type BarcodeDetectorCtor = new (opts?: { formats: string[] }) => BarcodeDetectorLike;

function detectorCtor(): BarcodeDetectorCtor | undefined {
  return (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
}

/** P1: leitura de código de barras pela câmera (BarcodeDetector, Chrome/Android). Some onde não há suporte. */
export function barcodeSupported() {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && !!detectorCtor();
}

export function BarcodeScanner({ onDetect, onClose }: { onDetect: (code: string) => void; onClose: () => void }) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    (async () => {
      try {
        const Detector = detectorCtor()!;
        const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) return onDetect(codes[0].rawValue);
          } catch { /* frame sem código */ }
          setTimeout(tick, 250);
        };
        tick();
      } catch {
        setError('Não deu para abrir a câmera. Libere a permissão no navegador ou digite o código.');
      }
    })();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDetect]);

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black" role="dialog" aria-label="Leitor de código de barras">
      <button onClick={onClose} className="touch absolute right-3 top-3 z-10 grid place-items-center rounded-full bg-black/50 text-white" aria-label="Fechar câmera"><X /></button>
      <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-x-8 top-1/2 h-32 -translate-y-1/2 rounded-card border-2 border-white/80" />
      <p className="absolute inset-x-0 bottom-10 px-6 text-center text-white" role="status">{error ?? 'Aponte a câmera para o código de barras.'}</p>
    </div>
  );
}
