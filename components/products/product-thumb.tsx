import Image from 'next/image';
import { Package } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ProductThumb({ url, name, size = 44, className }: { url?: string | null; name: string; size?: number; className?: string }) {
  return (
    <span className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-control bg-surface-2 text-muted', className)} style={{ width: size, height: size }}>
      {url ? <Image src={url} alt={name} width={size * 2} height={size * 2} className="h-full w-full object-cover" sizes={`${size}px`} /> : <Package className="h-5 w-5" strokeWidth={1.5} aria-hidden />}
    </span>
  );
}
