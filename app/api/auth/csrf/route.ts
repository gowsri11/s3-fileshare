import { NextResponse } from 'next/server';
import { getCsrfToken } from '@/lib/auth';

export async function GET() {
  try {
    const token = await getCsrfToken();

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json({ token });
  } catch (error) {
    console.error('Get CSRF token error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}

