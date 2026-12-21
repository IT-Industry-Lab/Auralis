import { cacheLife } from 'next/cache';
import { getPublicPosts } from '@/entities/post';

export async function getInitialPosts() {
  'use cache';
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  try {
    return await getPublicPosts(AbortSignal.timeout(8000));
  } catch (error) {
    // Keep the page available during API outages. The client can retry immediately.
    console.error(
      'Could not generate the public home page',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return null;
  }
}
