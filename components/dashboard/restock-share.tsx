'use client';

import * as React from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { formatQuantity } from '@/lib/format';

export function RestockShare({ orgName, items }: { orgName: string; items: { name: string; unit: string; qty: number }[] }) {
  const { toast } = useToast();
  const text = React.useMemo(
    () => `*Lista de compras · ${orgName}*\n\n` + items.map((i) => `• ${i.name}: ${formatQuantity(i.qty, i.unit)}`).join('\n') + '\n\n_Gerada no Smart Transaction_',
    [orgName, items],
  );
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
        className="touch inline-flex items-center gap-2 rounded-control bg-[#16A34A] px-4 font-medium text-white hover:brightness-110"><MessageCircle className="h-4 w-4" aria-hidden />Enviar no WhatsApp</a>
      <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(text); toast({ title: 'Lista copiada.' }); }}><Copy className="h-4 w-4" aria-hidden />Copiar lista</Button>
    </div>
  );
}
