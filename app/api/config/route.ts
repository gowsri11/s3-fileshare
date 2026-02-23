import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, validateCsrfToken } from '@/lib/auth';
import { getConfig, updateConfig, logAudit } from '@/lib/db';

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!user.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const config = await getConfig();
    return NextResponse.json({ config });
  } catch (error) {
    console.error('Get config error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!user.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();

    // Validate CSRF token
    if (!body.csrf_token || !(await validateCsrfToken(body.csrf_token))) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 403 });
    }

    const { allowed_buckets } = body;
    const config = await updateConfig({ allowed_buckets });

    // Audit log
    await logAudit(
      user.id,
      user.username,
      'update_config',
      'config',
      undefined,
      `Updated allowed buckets: ${allowed_buckets?.length === 0 ? 'all' : allowed_buckets?.join(', ')}`
    );

    return NextResponse.json({ config });
  } catch (error) {
    console.error('Update config error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}
