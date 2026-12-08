'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { useToast } from '@/components/ui/toast';
import { useMovementSheet } from '@/components/movements/movement-provider';
import { deleteProduct, setArchived } from '@/server/actions/products';

export function ProductActions({ id, name, archived, hasMovements, isAdmin }: { id: string; name: string; archived: boolean; hasMovements: boolean; isAdmin: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const { open } = useMovementSheet();
  const [del, setDel] = React.useState(false);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {!archived && <Button onClick={() => open({ product: { id, name } })}><Plus className="h-4 w-4" aria-hidden />Movimentar</Button>}
        {isAdmin && (
          <>
            <Link href={`/app/produtos/${id}/editar`} className={buttonVariants({ variant: 'outline' })}><Pencil className="h-4 w-4" aria-hidden />Editar</Link>
            <Button variant="outline" onClick={async () => {
              const r = await setArchived(id, !archived);
              toast(r.ok ? { title: r.message ?? 'Pronto.' } : { title: r.error, kind: 'error' });
              router.refresh();
            }}>{archived ? <><ArchiveRestore className="h-4 w-4" aria-hidden />Desarquivar</> : <><Archive className="h-4 w-4" aria-hidden />Arquivar</>}</Button>
            {!hasMovements && <Button variant="ghost" className="text-loss" onClick={() => setDel(true)}><Trash2 className="h-4 w-4" aria-hidden />Excluir</Button>}
          </>
        )}
      </div>
      <ConfirmDialog open={del} onClose={() => setDel(false)} title="Excluir produto?" confirmLabel="Excluir"
        description={<>Você vai excluir <strong>{name}</strong>. Como ele não tem movimentações, dá para excluir de vez. Isso não pode ser desfeito.</>}
        onConfirm={async () => {
          const r = await deleteProduct(id);
          if (!r.ok) { toast({ title: r.error, kind: 'error' }); return setDel(false); }
          toast({ title: r.message ?? 'Excluído.' });
          router.push('/app/produtos');
          router.refresh();
        }} />
    </>
  );
}
