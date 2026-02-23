import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, hashPassword, validatePassword, validateCsrfToken } from '@/lib/auth';
import { getAllUsers, toPublicUser, createUser, getUserByUsername, getUserByEmail, logAudit } from '@/lib/db';

export async function GET() {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!currentUser.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const users = (await getAllUsers()).map(toPublicUser);
    return NextResponse.json({ users });
  } catch (error) {
    console.error('List users error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}

// Admin creates new users
export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!currentUser.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { username, email, password, is_admin, allowed_buckets, csrf_token } = body;

    // Validate CSRF token
    if (!csrf_token || !(await validateCsrfToken(csrf_token))) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 403 });
    }

    if (!username || !email || !password) {
      return NextResponse.json(
        { error: 'Username, email, and password are required' },
        { status: 400 }
      );
    }

    // Validate password complexity
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return NextResponse.json(
        { error: passwordValidation.errors.join('. ') },
        { status: 400 }
      );
    }

    if (await getUserByUsername(username)) {
      return NextResponse.json(
        { error: 'Username already exists' },
        { status: 400 }
      );
    }

    if (await getUserByEmail(email)) {
      return NextResponse.json(
        { error: 'Email already exists' },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser(
      username,
      email,
      passwordHash,
      is_admin || false,
      allowed_buckets || null
    );

    // Audit log
    await logAudit(
      currentUser.id,
      currentUser.username,
      'create_user',
      'user',
      user.id,
      `Created user: ${username} (admin: ${is_admin || false})`
    );

    return NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}
