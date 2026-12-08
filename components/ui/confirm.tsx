'use client';

import * as React from 'react';
import { Button } from './button';
import { Sheet } from './sheet';

/** Confirmação só para ações destrutivas. O resto usa Desfazer. */
export function ConfirmDialog({
  open, onClose, title, description, confirmLabel, onConfirm, danger = true,
}: {
  open: boolean; onClose: () => void; title: string; description: React.ReactNode;
  confirmLabel: string; onConfirm: () => Promise<void> | void; danger?: boolean;
}) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-muted">{description}</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try { await onConfirm(); } finally { setBusy(false); }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  );
}
