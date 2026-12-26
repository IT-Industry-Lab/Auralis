import { startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { publicProfileOptions } from '@/entities/user';
import { useGetMeQuery } from '@/features/auth';
import { ROUTES } from '@/shared/constants';
import { useHydrated } from '@/shared/lib/useHydrated';

export function useProfile(userId: string | undefined, creating: boolean) {
  const router = useRouter();
  const session = useGetMeQuery();
  const hydrated = useHydrated();
  const viewer = hydrated && session.isSuccess ? session.data : null;
  const [editorSession, setEditorSession] = useState(0);

  useEffect(() => {
    if (!hydrated || userId !== undefined || !session.isSuccess || session.isFetching) return;
    if (!viewer) router.replace(ROUTES.signIn);
    else if (!creating) router.replace(ROUTES.profileById(viewer.id));
  }, [hydrated, userId, session.isSuccess, session.isFetching, viewer, creating, router]);

  function closeEditor() {
    if (!viewer) return;
    // Next can preserve the mounted editor between visits to /create.
    startTransition(() => {
      setEditorSession((value) => value + 1);
      router.replace(ROUTES.profileById(viewer.id));
    });
  }

  const id = userId ?? (creating ? viewer?.id : undefined);
  const invalidId = id !== undefined && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)));
  const owner = viewer && viewer.id === id ? viewer : null;
  const profile = useQuery({ ...publicProfileOptions(id ?? ''), enabled: !!id });
  return {
    session,
    checking: !hydrated || session.isPending,
    id,
    invalidId,
    viewerId: viewer?.id,
    owner,
    profile,
    name: profile.data?.username || owner?.name || `User ${id}`,
    editorSession,
    closeEditor,
  };
}
