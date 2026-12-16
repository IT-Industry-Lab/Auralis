'use client';

import type { ReactNode } from 'react';
import { useGetMeQuery } from '@/features/auth';
import { AppSidebar } from '@/widgets/AppSidebar';
import { Header } from '@/widgets/Header';
import styles from './layout.module.css';

export function AppShell({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useGetMeQuery();

  return (
    <>
      <Header
        isAuthenticated={isPending ? undefined : Boolean(user)}
        languageOptions={[{ value: 'en', label: 'English' }]}
        languageValue="en"
      />
      <div className={styles.workspace}>
        {user && <AppSidebar key={user.id} user={user} />}
        {children}
      </div>
    </>
  );
}
