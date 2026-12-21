import { getInitialPosts } from '../model/getInitialPosts';
import { PublicHome } from './PublicHome';

export async function HomePage() {
  return <PublicHome initialData={await getInitialPosts()} />;
}
