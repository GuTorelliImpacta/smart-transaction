'use client';

import * as React from 'react';
import type { MemberRole } from '@/types/domain';

export interface AppInfo {
  orgId: string;
  orgName: string;
  timezone: string;
  role: MemberRole;
  isAdmin: boolean;
  canWrite: boolean;
  userId: string;
}

const Ctx = React.createContext<AppInfo | null>(null);
export const AppInfoProvider = Ctx.Provider;

export function useApp(): AppInfo {
  const v = React.useContext(Ctx);
  if (!v) throw new Error('useApp fora do AppInfoProvider');
  return v;
}
