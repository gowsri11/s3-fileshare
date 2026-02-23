import { NextRequest, NextResponse } from 'next/server';
import { authenticateUser, createToken } from '@/lib/auth';
import { toPublicUser, logAction, ensureDefaultAdmin } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    // Ensure default admin exists on first login attempt
    await ensureDefaultAdmin();
    
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Username and password are required' },
        { status: 400 }
      );
    }

    const user = await authenticateUser(username, password);
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid username or password' },
        { status: 401 }
      );
    }

    const token = await createToken(user.id, user.username);

    // Log the login
    await logAction(user.id, user.username, 'login');

    const response = NextResponse.json({
      user: toPublicUser(user),
      token,
    });

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 4, // 4 hours (matches token expiry)
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}
