import { ComponentPropsWithoutRef } from 'react';

export type AppSidebarProps = {
  user: { id: string; email: string };
  isDisabled?: boolean;
} & ComponentPropsWithoutRef<'aside'>;
