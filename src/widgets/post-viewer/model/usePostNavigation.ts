import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { parsePostId } from '@/entities/post';
import { ROUTES } from '@/shared/constants';

// Keep the current grid (including scroll and loaded pages) behind the dialog.
// A new tab or a reload uses the server-rendered /profile/[userId] route instead.
export function openPost(authorId: string, postId: number) {
  const href = ROUTES.post(authorId, postId);
  window.history.pushState({ postOverlay: href }, '', href);
}

export function usePostNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const authorId = pathname.match(/^\/profile\/([1-9]\d*)$/)?.[1];
  const ids = params.getAll('postId');
  const postId = parsePostId(ids.length > 1 ? ids : ids[0]);

  function closePost() {
    if (window.history.state?.postOverlay === window.location.pathname + window.location.search) {
      router.back();
    } else if (authorId) {
      // Direct entries have no known in-app predecessor.
      window.history.replaceState(null, '', ROUTES.profileById(authorId));
    }
  }

  return { authorId, postId: authorId ? postId : undefined, closePost };
}
