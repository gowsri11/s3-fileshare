import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, verifyPassword, hashPassword, validatePassword, validateCsrfToken } from '@/lib/auth';
import { getUserById, updateUser, logAction } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { current_password, new_password, csrf_token } = await request.json();

    // Validate CSRF token
    if (!csrf_token || !(await validateCsrfToken(csrf_token))) {
      return NextResponse.json({ error: 'Invalid CSRF token' }, { status: 403 });
    }

    if (!current_password || !new_password) {
      return NextResponse.json(
        { error: 'Current password and new password are required' },
        { status: 400 }
      );
    }

    const user = await getUserById(payload.userId);
    if (!user || !user.is_active) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Verify current password
    const isValidPassword = await verifyPassword(current_password, user.password_hash);
    if (!isValidPassword) {
      return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 });
    }

    // Validate new password
    const validation = validatePassword(new_password);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.errors.join(', ') }, { status: 400 });
    }

    // Check new password is different
    const isSamePassword = await verifyPassword(new_password, user.password_hash);
    if (isSamePassword) {
      return NextResponse.json(
        { error: 'New password must be different from current password' },
        { status: 400 }
      );
    }

    // Update password
    const newHash = await hashPassword(new_password);
    await updateUser(user.id, { password_hash: newHash });

    // Log the action
    await logAction(user.id, user.username, 'password_change');

    return NextResponse.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ error: 'An error occurred' }, { status: 500 });
  }
}
