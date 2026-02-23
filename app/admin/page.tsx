import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import AdminClient from './AdminClient';

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  if (!user.is_admin) {
    redirect('/');
  }

  return <AdminClient user={user} />;
}
