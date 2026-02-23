import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import ExplorerClient from './ExplorerClient';

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return <ExplorerClient user={user} />;
}
