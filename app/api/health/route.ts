import { NextResponse } from 'next/server';
import { Pool } from 'pg';

// Use a simple query to check database connectivity
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
});

export async function GET() {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    checks: {
      database: 'unknown' as 'healthy' | 'unhealthy' | 'unknown',
    },
  };

  try {
    // Check database
    const result = await pool.query('SELECT 1');
    health.checks.database = result.rows.length > 0 ? 'healthy' : 'unhealthy';
  } catch (error) {
    health.checks.database = 'unhealthy';
    health.status = 'unhealthy';
    console.error('Health check - Database error:', error);
  }

  const statusCode = health.status === 'healthy' ? 200 : 503;
  return NextResponse.json(health, { status: statusCode });
}

