import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getAllAwsBuckets } from '@/lib/s3';
import { getConfiguredBuckets } from '@/lib/db';

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!user.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const allBuckets = await getAllAwsBuckets();
    const configuredBuckets = await getConfiguredBuckets();

    // For user assignment, show configured buckets (or all if none configured)
    const buckets = configuredBuckets.length > 0 ? configuredBuckets : allBuckets;

    return NextResponse.json({
      buckets,           // For user assignment form
      allBuckets,        // All AWS buckets for settings
      configuredBuckets  // Currently configured buckets
    });
  } catch (error) {
    console.error('Get available buckets error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}
