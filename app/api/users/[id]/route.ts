import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, hashPassword, validatePassword, validateCsrfToken } from '@/lib/auth';
import { getUserById, updateUser, deleteUser, toPublicUser, logAudit } from '@/lib/db';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!currentUser.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const userId = parseInt(id, 10);
    const body = await request.json();

    // Validate CSRF token
    if (!body.csrf_token || !(await validateCsrfToken(body.csrf_token))) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 403 });
    }

    const user = await getUserById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const updates: {
      is_active?: boolean;
      is_admin?: boolean;
      allowed_buckets?: string[] | null;
      password_hash?: string;
    } = {};

    const changes: string[] = [];

    if (typeof body.is_active === 'boolean') {
      updates.is_active = body.is_active;
      changes.push(`is_active: ${body.is_active}`);
    }
    if (typeof body.is_admin === 'boolean') {
      updates.is_admin = body.is_admin;
      changes.push(`is_admin: ${body.is_admin}`);
    }
    if (body.allowed_buckets !== undefined) {
      updates.allowed_buckets = body.allowed_buckets;
      changes.push(`allowed_buckets: ${body.allowed_buckets === null ? 'all' : body.allowed_buckets.join(', ')}`);
    }
    if (body.password && typeof body.password === 'string') {
      // Validate password complexity
      const passwordValidation = validatePassword(body.password);
      if (!passwordValidation.valid) {
        return NextResponse.json(
          { error: passwordValidation.errors.join('. ') },
          { status: 400 }
        );
      }
      updates.password_hash = await hashPassword(body.password);
      changes.push('password changed');
    }

    const updatedUser = await updateUser(userId, updates);
    if (!updatedUser) {
      return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
    }

    // Audit log
    await logAudit(
      currentUser.id,
      currentUser.username,
      'update_user',
      'user',
      userId,
      `Updated user ${user.username}: ${changes.join(', ')}`
    );

    return NextResponse.json({ user: toPublicUser(updatedUser) });
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!currentUser.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const userId = parseInt(id, 10);

    // Get CSRF token from header for DELETE requests
    const csrfToken = request.headers.get('X-CSRF-Token');
    if (!csrfToken || !(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 403 });
    }

    if (userId === currentUser.id) {
      return NextResponse.json(
        { error: 'Cannot delete yourself' },
        { status: 400 }
      );
    }

    const user = await getUserById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const deleted = await deleteUser(userId);
    if (!deleted) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Audit log
    await logAudit(
      currentUser.id,
      currentUser.username,
      'delete_user',
      'user',
      userId,
      `Deleted user: ${user.username}`
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}
