import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { listObjects, searchObjects } from '@/lib/s3';
import { logAction, getUserById } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bucket: string }> }
) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { bucket } = await params;
    const { searchParams } = new URL(request.url);
    const prefix = searchParams.get('prefix') || '';
    const search = searchParams.get('search') || '';

    const fullUser = await getUserById(user.id);
    const userBuckets = fullUser?.allowed_buckets ?? null;

    let objects;
    if (search) {
      objects = await searchObjects(bucket, prefix, search, userBuckets);
      await logAction(user.id, user.username, 'search');
    } else {
      objects = await listObjects(bucket, prefix, userBuckets);
      await logAction(user.id, user.username, 'browse');
    }

    return NextResponse.json({ objects });
  } catch (error) {
    console.error('List objects error:', error);
    // Sanitized error - don't expose internal details
    const isAccessError = error instanceof Error && error.message.includes('not allowed');
    return NextResponse.json(
      { error: isAccessError ? 'Access denied' : 'An error occurred' },
      { status: isAccessError ? 403 : 500 }
    );
  }
}
