import { useState } from 'react';
import { formatPostTime, type Post, usePost } from '@/entities/post';

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

export type PostViewerOptions = {
  postId: number;
  authorId: string;
  viewerId?: string;
  authorName: string;
  avatarUrl?: string;
  preview?: Post;
};

export function usePostViewer(options: PostViewerOptions) {
  const { postId, authorId, viewerId, preview } = options;
  const detail = usePost(postId);
  const [index, setIndex] = useState(0);
  const [action, setAction] = useState<'edit' | 'delete' | null>(null);
  const mismatch = Boolean(detail.data && String(detail.data.authorId) !== authorId);
  const missing = detail.data === null || (mismatch && !preview);
  const post = missing ? undefined : mismatch ? preview : (detail.data ?? preview);
  const owner = viewerId === authorId;
  const canManage = owner && !mismatch && detail.isSuccess && detail.fetchStatus === 'idle';
  const date = post ? Date.parse(post.createdAt) : NaN;

  return {
    post,
    authorName: post?.author?.username ?? options.authorName,
    avatarUrl: post?.author ? (post.author.avatarUrl ?? undefined) : options.avatarUrl,
    owner,
    canManage,
    missing,
    failed: detail.isError || mismatch,
    retry: () => void detail.refetch(),
    index,
    setIndex,
    action: owner ? action : null,
    setAction,
    date: Number.isFinite(date) ? dateFormat.format(date) : undefined,
    relativeTime:
      post && detail.dataUpdatedAt && Number.isFinite(date)
        ? formatPostTime(post.createdAt, detail.dataUpdatedAt)
        : undefined,
  };
}
