import { cacheLife } from 'next/cache';
import { getPublicPosts } from './api/posts';

export async function getCachedPublicPosts() {
  'use cache';
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  try {
    return await getPublicPosts(AbortSignal.timeout(8000));
  } catch (error) {
    // Keep the page available during API outages. The client can retry immediately.
    console.error(
      'Could not fetch public posts',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return null;
  }
}
