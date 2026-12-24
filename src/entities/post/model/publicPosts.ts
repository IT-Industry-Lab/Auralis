import { parsePost } from './post';

function parsePublicPost(value: unknown) {
  const post = parsePost(value);
  if (!value || typeof value !== 'object' || !('author' in value)) {
    throw new Error('Missing public post author');
  }
  const { author } = value;
  if (
    !author ||
    typeof author !== 'object' ||
    !('id' in author) ||
    author.id !== post.authorId ||
    !('username' in author) ||
    typeof author.username !== 'string' ||
    !Number.isFinite(Date.parse(post.createdAt))
  ) {
    throw new Error('Invalid public post');
  }
  const avatarUrl =
    'avatarUrl' in author &&
    typeof author.avatarUrl === 'string' &&
    /^https?:\/\//i.test(author.avatarUrl) &&
    URL.canParse(author.avatarUrl)
      ? author.avatarUrl
      : null;
  return { ...post, author: { username: author.username, avatarUrl } };
}

export type PublicPost = ReturnType<typeof parsePublicPost>;

export const publicPostsKey = ['posts', 'public'] as const;

// Until the API exposes a public profile, only recent posts carry author details.
export function findPublicAuthor(posts: PublicPost[], userId: string) {
  return posts.find((post) => String(post.authorId) === userId)?.author;
}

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
