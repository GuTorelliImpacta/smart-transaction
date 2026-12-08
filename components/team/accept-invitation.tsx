'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { acceptInvitation } from '@/server/actions/team';

export function AcceptInvitation({ token }: { token: string }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <div className="space-y-3">
      <Button size="lg" className="w-full" loading={busy} onClick={async () => { setBusy(true); const r = await acceptInvitation(token); if (r && !r.ok) { setError(r.error); setBusy(false); } }}>Aceitar convite</Button>
      {error && <p role="alert" className="rounded-control bg-loss-bg px-3 py-2 text-sm text-loss">{error}</p>}
    </div>
  );
}
