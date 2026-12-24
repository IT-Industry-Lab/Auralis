import { startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { findPublicAuthor, getPublicPosts, publicPostsKey, type PublicPost } from '@/entities/post';
import { useGetMeQuery } from '@/features/auth';
import { ROUTES } from '@/shared/constants';
import { useHydrated } from '@/shared/lib/useHydrated';

export function useProfile(
  userId: string | undefined,
  creating: boolean,
  author?: PublicPost['author']
) {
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
  const owner = viewer && viewer.id === id ? viewer : null;
  // The home page may have refreshed since the server snapshot. Read its cache without polling.
  const { data: cachedAuthor } = useQuery({
    queryKey: publicPostsKey,
    queryFn: ({ signal }) => getPublicPosts(signal),
    enabled: false,
    select: (data) => (id ? findPublicAuthor(data.items, id) : undefined),
  });
  const publicAuthor = cachedAuthor ?? author;
  return {
    session,
    checking: !hydrated || session.isPending,
    id,
    viewerId: viewer?.id,
    owner,
    name: publicAuthor?.username || owner?.name || `User ${id}`,
    avatarUrl: owner?.avatarUrl ?? publicAuthor?.avatarUrl ?? undefined,
    editorSession,
    closeEditor,
  };
}
