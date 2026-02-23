import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { listBuckets } from '@/lib/s3';
import { logAction, getUserById } from '@/lib/db';

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const fullUser = await getUserById(user.id);
    const buckets = await listBuckets(fullUser?.allowed_buckets ?? null);

    // Log the action
    await logAction(user.id, user.username, 'list_buckets');

    return NextResponse.json({ buckets });
  } catch (error) {
    console.error('List buckets error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}
