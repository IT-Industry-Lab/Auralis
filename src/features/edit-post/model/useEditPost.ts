import { useRef, useState, type FormEvent } from 'react';
import { PostError, useUpdatePost, type Post } from '@/entities/post';

const descriptionLimit = 500;

function getErrorMessage(error: Error | null) {
  if (!error) return;
  if (error instanceof PostError) {
    switch (error.status) {
      case 400:
        return 'Invalid description. Check your text and try again.';
      case 401:
        return 'Your session has expired. Please sign in again.';
      case 403:
        return 'Only the owner can edit this post.';
      case 404:
        return 'This post is no longer available.';
    }
  }
  return 'Could not save changes. Please try again.';
}

export function useEditPost(post: Post, getAccessToken: () => string | null, onClose: () => void) {
  // Keep the original value stable if a background request refreshes the post.
  const [original] = useState(post.description ?? '');
  const [description, setDescription] = useState(original);
  const [confirmClose, setConfirmClose] = useState(false);
  const saving = useRef(false);
  const { mutate, error, reset, isPending } = useUpdatePost(post, getAccessToken);
  const changed = description !== original;
  const cannotEdit = error instanceof PostError && [401, 403, 404].includes(error.status);
  const canSave = changed && description.length <= descriptionLimit && !isPending && !cannotEdit;

  function changeDescription(value: string) {
    if (error && !cannotEdit) reset();
    setDescription(value);
  }

  function requestClose() {
    if (saving.current) return;
    if (changed) setConfirmClose(true);
    else onClose();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || !canSave || confirmClose) return;
    // A second submit can arrive before the mutation's pending state renders.
    saving.current = true;
    mutate(description === '' ? null : description, {
      onSuccess: onClose,
      onSettled: () => {
        saving.current = false;
      },
    });
  }

  const message = getErrorMessage(error);
  const invalid = error instanceof PostError && error.status === 400;
  return {
    description,
    descriptionLimit,
    changeDescription,
    fieldError: invalid ? message : undefined,
    formError: invalid ? undefined : message,
    canSave,
    isPending,
    save,
    requestClose,
    confirmClose,
    keepEditing: () => setConfirmClose(false),
    discard: onClose,
  };
}
