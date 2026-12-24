import { API_BASE_URL } from '@/shared/api';
import { parsePost } from '../model/post';
import { parsePublicPosts } from '../model/publicPosts';

const postsUrl = `${API_BASE_URL}/posts`;
export const profileLimit = 8;

export class PostError extends Error {
  constructor(readonly status: number) {
    super(`Posts request failed (${status})`);
  }
}

async function read(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(postsUrl + path, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok) throw new PostError(response.status);
  return response.json();
}

export async function getPublicPosts(signal: AbortSignal) {
  const data = await read('/public?limit=4', signal);
  return { ...parsePublicPosts(data), fetchedAt: Date.now() };
}

export async function getUserPosts(authorId: string, cursor: number | null, signal: AbortSignal) {
  const params = new URLSearchParams({ limit: String(profileLimit) });
  if (cursor !== null) params.set('cursor', String(cursor));
  const data = await read(`/user/${encodeURIComponent(authorId)}?${params}`, signal);
  if (
    !data ||
    typeof data !== 'object' ||
    !('items' in data) ||
    !Array.isArray(data.items) ||
    !('hasMore' in data) ||
    typeof data.hasMore !== 'boolean'
  ) {
    throw new Error('Invalid posts response');
  }
  const posts = data.items.map(parsePost);
  if (posts.some((post) => String(post.authorId) !== authorId))
    throw new Error('Unexpected author');
  if (!data.hasMore) return { items: posts, nextCursor: null };
  if (
    !posts.length ||
    !('nextCursor' in data) ||
    typeof data.nextCursor !== 'number' ||
    !Number.isSafeInteger(data.nextCursor) ||
    data.nextCursor <= 0 ||
    data.nextCursor === cursor
  ) {
    throw new Error('Invalid posts cursor');
  }
  return { items: posts, nextCursor: data.nextCursor };
}

export async function getPost(id: number, signal: AbortSignal) {
  const post = parsePost(await read(`/${id}`, signal));
  if (post.id !== id) throw new Error('Unexpected post');
  return post;
}

export async function updatePost(id: number, description: string | null, token: string | null) {
  if (!token) throw new PostError(401);
  const response = await fetch(`${postsUrl}/${id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ description }),
  });
  if (response.status !== 200) throw new PostError(response.status);
  const post = parsePost(await response.json());
  if (post.id !== id) throw new Error('Unexpected post');
  return post;
}

export async function deletePost(id: number, token: string | null) {
  if (!token) throw new PostError(401);
  const response = await fetch(`${postsUrl}/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return 'missing';
  if (response.status !== 204) throw new PostError(response.status);
  return 'deleted';
}

export type Publication = { photos: Blob[]; description: string };

export async function publishPost({ photos, description }: Publication, token: string | null) {
  if (!token) throw new PostError(401);
  const body = new FormData();
  photos.forEach((photo, i) => {
    const ext = photo.type === 'image/png' ? 'png' : 'jpg';
    body.append('files', photo, `photo-${i + 1}.${ext}`);
  });
  if (description) body.append('description', description);

  const response = await fetch(postsUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(120000),
    body,
  });
  if (response.status !== 201) throw new PostError(response.status);
  // A 201 confirms publication even if the response body cannot be used to update the list.
  try {
    return parsePost(await response.json());
  } catch {
    return null;
  }
}
