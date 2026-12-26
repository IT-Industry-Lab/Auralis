import { parsePost } from './post';

function parsePublicPost(value: unknown) {
  const post = parsePost(value);
  if (!post.author || !Number.isFinite(Date.parse(post.createdAt))) {
    throw new Error('Invalid public post');
  }
  return {
    ...post,
    author: { ...post.author, username: post.author.username ?? `User ${post.authorId}` },
  };
}

export type PublicPost = ReturnType<typeof parsePublicPost>;

export const publicPostsKey = ['posts', 'public'] as const;

export function parsePublicPosts(data: unknown) {
  if (
    !data ||
    typeof data !== 'object' ||
    !('items' in data) ||
    !Array.isArray(data.items) ||
    !('totalUsers' in data) ||
    typeof data.totalUsers !== 'number' ||
    !Number.isSafeInteger(data.totalUsers) ||
    data.totalUsers < 0
  ) {
    throw new Error('Invalid public posts response');
  }
  const items = data.items
    .map(parsePublicPost)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id)
    .slice(0, 4);
  return { items, totalUsers: data.totalUsers };
}
