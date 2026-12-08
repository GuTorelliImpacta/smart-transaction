import * as React from 'react';

/** Ilustração em traço fino: caixas e setas no gradiente da marca (sempre o mesmo estilo). */
export function EmptyIllustration() {
  return (
    <svg width="120" height="96" viewBox="0 0 120 96" fill="none" aria-hidden className="mx-auto">
      <defs>
        <linearGradient id="eg" x1="0" y1="0" x2="120" y2="96" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2F5BFF" /><stop offset="0.55" stopColor="#8B5CF6" /><stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <g stroke="url(#eg)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M30 40 60 26l30 14v32L60 86 30 72V40Z" /><path d="m30 40 30 14 30-14M60 54v32" />
        <path d="M8 22h16m-6-6 6 6-6 6" opacity=".7" /><path d="M112 74H96m6-6-6 6 6 6" opacity=".7" />
      </g>
    </svg>
  );
}

export function EmptyState({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <EmptyIllustration />
      {title && <h3 className="text-lg">{title}</h3>}
      <p className="max-w-sm text-muted">{children}</p>
      {action}
    </div>
  );
}
