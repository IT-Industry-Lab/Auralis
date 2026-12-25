import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidatePublicProfile } from '@/entities/user';
import { PostError, useDeletePostMutation, type Post } from '@/entities/post';
import { notify } from '@/shared/lib/notifications';

function getDeleteError(error: Error | null) {
  if (!error) return;
  if (error instanceof PostError) {
    if (error.status === 401) return 'Your session has expired. Please sign in again.';
    if (error.status === 403) return 'Only the owner can delete this post.';
  }
  return 'Could not delete the post. Please try again.';
}

export type DeletePostOptions = {
  post: Post;
  getAccessToken: () => string | null;
  onCancel: () => void;
  onDeleted: () => void;
};

export function useDeletePost({ post, getAccessToken, onCancel, onDeleted }: DeletePostOptions) {
  const client = useQueryClient();
  const { mutateAsync, isPending, error } = useDeletePostMutation(post, getAccessToken);
  const submitting = useRef(false);
  const denied = error instanceof PostError && (error.status === 401 || error.status === 403);

  function cancel() {
    if (!submitting.current) onCancel();
  }

  async function confirm() {
    if (submitting.current || denied) return;
    submitting.current = true;
    const result = await mutateAsync().catch(() => {
      // The mutation exposes the error for the open dialog.
      submitting.current = false;
    });
    if (!result) return;
    void invalidatePublicProfile(client, String(post.authorId));
    onDeleted();
    if (result === 'missing') {
      notify({ variant: 'error', message: 'This post is no longer available.' });
    }
  }

  return {
    cancel,
    confirm,
    isPending,
    canConfirm: !isPending && !denied,
    error: getDeleteError(error),
  };
}
