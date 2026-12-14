type PostImage = {
  id: number;
  url: string;
  order: number;
};

export type Post = {
  id: number;
  authorId: number;
  createdAt: string;
  updatedAt: string;
  description: string | null;
  images: PostImage[];
};

function isImage(value: unknown): value is PostImage {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    Number.isSafeInteger(value.id) &&
    'order' in value &&
    Number.isSafeInteger(value.order) &&
    'url' in value &&
    typeof value.url === 'string' &&
    /^https?:\/\//i.test(value.url) &&
    URL.canParse(value.url)
  );
}

export function parsePost(value: unknown): Post {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    typeof value.id !== 'number' ||
    !Number.isSafeInteger(value.id) ||
    !('authorId' in value) ||
    typeof value.authorId !== 'number' ||
    !Number.isSafeInteger(value.authorId) ||
    !('description' in value) ||
    (value.description !== null && typeof value.description !== 'string') ||
    !('createdAt' in value) ||
    typeof value.createdAt !== 'string' ||
    !('updatedAt' in value) ||
    typeof value.updatedAt !== 'string' ||
    !('images' in value) ||
    !Array.isArray(value.images) ||
    !value.images.length ||
    !value.images.every(isImage)
  )
    throw new Error('Invalid post response');
  const { id, authorId, description, createdAt, updatedAt, images } = value;
  return {
    id,
    authorId,
    description,
    createdAt,
    updatedAt,
    images: [...images].sort((a, b) => a.order - b.order),
  };
}
