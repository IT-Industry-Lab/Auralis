import { startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGetMeQuery } from '@/features/auth';
import { usePublicProfileQuery } from '@/entities/profile';
import { ROUTES } from '@/shared/constants';

export function useProfile(userId: string | undefined, creating: boolean) {
  const router = useRouter();
  const session = useGetMeQuery();
  const viewer = session.isSuccess ? session.data : null;
  const id = userId ?? (creating ? viewer?.id : undefined);
  const [editorSession, setEditorSession] = useState(0);
  const profile = usePublicProfileQuery(id);

  useEffect(() => {
    if (userId !== undefined || !session.isSuccess || session.isFetching) return;
    if (!viewer) router.replace(ROUTES.signIn);
    else if (!creating) router.replace(ROUTES.profileById(viewer.id));
  }, [userId, session.isSuccess, session.isFetching, viewer, creating, router]);

  function closeEditor() {
    if (!viewer) return;
    // Next can preserve the mounted editor between visits to /create.
    startTransition(() => {
      setEditorSession((value) => value + 1);
      router.replace(ROUTES.profileById(viewer.id));
    });
  }

  const owner = viewer && viewer.id === id ? viewer : null;
  const publicName = profile.data
    ? `${profile.data.firstName} ${profile.data.lastName}`.trim() || profile.data.username
    : undefined;
  return {
    session,
    profile,
    id,
    invalidId: id !== undefined && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))),
    viewerId: viewer?.id,
    owner,
    name: publicName || owner?.name || `User ${id}`,
    aboutMe: profile.data?.aboutMe ?? owner?.aboutMe,
    avatarUrl: profile.data?.avatarUrl ?? owner?.avatarUrl,
    editorSession,
    closeEditor,
  };
}
