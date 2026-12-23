import { getCachedPublicPosts } from '@/entities/post/server';
import { PublicHome } from './PublicHome';

export async function HomePage() {
  return <PublicHome initialData={await getCachedPublicPosts()} />;
}
