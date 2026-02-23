import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, validateCsrfToken } from '@/lib/auth';
import { getPresignedUrl } from '@/lib/s3';
import { logAction, getUserById } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { bucket, key, csrf_token } = body;

    // Validate CSRF token
    if (!csrf_token || !(await validateCsrfToken(csrf_token))) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 403 });
    }

    if (!bucket || !key) {
      return NextResponse.json(
        { error: 'Bucket and key are required' },
        { status: 400 }
      );
    }

    const fullUser = await getUserById(user.id);
    const url = await getPresignedUrl(bucket, key, fullUser?.allowed_buckets ?? null);

    // Log the download
    await logAction(user.id, user.username, 'download');

    return NextResponse.json({ url });
  } catch (error) {
    console.error('Get download URL error:', error);
    // Sanitized error - don't expose internal details
    const isAccessError = error instanceof Error && error.message.includes('not allowed');
    return NextResponse.json(
      { error: isAccessError ? 'Access denied' : 'Failed to generate download URL' },
      { status: isAccessError ? 403 : 500 }
    );
  }
}
