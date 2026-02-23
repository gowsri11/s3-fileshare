import { Pool } from 'pg';

// Initialize PostgreSQL connection pool
// SSL is enabled by default for AWS RDS
const sslConfig = process.env.DATABASE_SSL === 'false' 
  ? false 
  : { rejectUnauthorized: false };

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslConfig,
});

// Log connection info (without sensitive data)
if (process.env.NODE_ENV !== 'production') {
  console.log('Database SSL:', sslConfig ? 'enabled' : 'disabled');
}

export interface User {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  is_active: boolean;
  is_admin: boolean;
  allowed_buckets: string[] | null;
  created_at: string;
}

export interface UserPublic {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  is_admin: boolean;
  allowed_buckets: string[] | null;
}

export interface DailyStat {
  user_id: number;
  username: string;
  date: string;
  action: string;
  count: number;
}

export interface AppConfig {
  allowed_buckets: string[];
}

export interface AuditLog {
  timestamp: string;
  admin_id: number;
  admin_username: string;
  action: string;
  target_type: string;
  target_id?: number;
  details: string;
}

export function toPublicUser(user: User): UserPublic {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    is_active: user.is_active,
    is_admin: user.is_admin,
    allowed_buckets: user.allowed_buckets,
  };
}

// User functions
export async function getUserByUsername(username: string): Promise<User | undefined> {
  const result = await pool.query(
    'SELECT * FROM users WHERE username = $1',
    [username]
  );
  return result.rows[0] as User | undefined;
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const result = await pool.query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0] as User | undefined;
}

export async function getUserById(id: number): Promise<User | undefined> {
  const result = await pool.query(
    'SELECT * FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0] as User | undefined;
}

export async function createUser(
  username: string,
  email: string,
  passwordHash: string,
  isAdmin: boolean = false,
  allowedBuckets: string[] | null = null
): Promise<User> {
  const result = await pool.query(
    `INSERT INTO users (username, email, password_hash, is_active, is_admin, allowed_buckets)
     VALUES ($1, $2, $3, true, $4, $5)
     RETURNING *`,
    [username, email, passwordHash, isAdmin, allowedBuckets]
  );
  return result.rows[0] as User;
}

export async function getAllUsers(): Promise<User[]> {
  const result = await pool.query('SELECT * FROM users ORDER BY id');
  return result.rows as User[];
}

export async function updateUser(
  id: number,
  updates: { is_active?: boolean; is_admin?: boolean; allowed_buckets?: string[] | null; password_hash?: string }
): Promise<User | undefined> {
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (updates.is_active !== undefined) {
    setClauses.push(`is_active = $${paramIndex++}`);
    values.push(updates.is_active);
  }
  if (updates.is_admin !== undefined) {
    setClauses.push(`is_admin = $${paramIndex++}`);
    values.push(updates.is_admin);
  }
  if (updates.allowed_buckets !== undefined) {
    setClauses.push(`allowed_buckets = $${paramIndex++}`);
    values.push(updates.allowed_buckets);
  }
  if (updates.password_hash !== undefined) {
    setClauses.push(`password_hash = $${paramIndex++}`);
    values.push(updates.password_hash);
  }

  if (setClauses.length === 0) return getUserById(id);

  values.push(id);
  const result = await pool.query(
    `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
    values
  );
  return result.rows[0] as User | undefined;
}

export async function deleteUser(id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM users WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

// Daily stats functions
export async function logAction(userId: number, username: string, action: string): Promise<void> {
  const today = new Date().toISOString().split('T')[0];

  // Upsert: increment if exists, insert if not
  await pool.query(
    `INSERT INTO daily_stats (user_id, username, date, action, count)
     VALUES ($1, $2, $3, $4, 1)
     ON CONFLICT (user_id, date, action)
     DO UPDATE SET count = daily_stats.count + 1`,
    [userId, username, today, action]
  );

  // Clean up old stats (older than 90 days)
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 90);
  await pool.query('DELETE FROM daily_stats WHERE date < $1', [cutoffDate.toISOString().split('T')[0]]);
}

export async function getDailyStats(filters?: {
  username?: string;
  action?: string;
  startDate?: string;
  endDate?: string;
}): Promise<DailyStat[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (filters?.username) {
    conditions.push(`username ILIKE $${paramIndex++}`);
    values.push(`%${filters.username}%`);
  }
  if (filters?.action) {
    conditions.push(`action = $${paramIndex++}`);
    values.push(filters.action);
  }
  if (filters?.startDate) {
    conditions.push(`date >= $${paramIndex++}`);
    values.push(filters.startDate);
  }
  if (filters?.endDate) {
    conditions.push(`date <= $${paramIndex++}`);
    values.push(filters.endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT user_id, username, date, action, count 
     FROM daily_stats ${whereClause}
     ORDER BY date DESC, username, action`,
    values
  );

  return result.rows.map(row => ({
    ...row,
    date: row.date instanceof Date ? row.date.toISOString().split('T')[0] : row.date,
  })) as DailyStat[];
}

export async function getUniqueActions(): Promise<string[]> {
  const result = await pool.query(
    'SELECT DISTINCT action FROM daily_stats ORDER BY action'
  );
  return result.rows.map(row => row.action);
}

// Audit logging functions
export async function logAudit(
  adminId: number,
  adminUsername: string,
  action: string,
  targetType: string,
  targetId: number | undefined,
  details: string
): Promise<void> {
  await pool.query(
    `INSERT INTO audit_logs (admin_id, admin_username, action, target_type, target_id, details)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [adminId, adminUsername, action, targetType, targetId ?? null, details]
  );

  // Clean up old audit logs (older than 90 days)
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 90);
  await pool.query('DELETE FROM audit_logs WHERE timestamp < $1', [cutoffDate.toISOString()]);
}

export async function getAuditLogs(limit: number = 100): Promise<AuditLog[]> {
  const result = await pool.query(
    `SELECT timestamp, admin_id, admin_username, action, target_type, target_id, details
     FROM audit_logs ORDER BY timestamp DESC LIMIT $1`,
    [limit]
  );
  return result.rows as AuditLog[];
}

// Config functions
export async function getConfig(): Promise<AppConfig> {
  const result = await pool.query(
    "SELECT value FROM app_config WHERE key = 'allowed_buckets'"
  );
  if (result.rows.length === 0) {
    return { allowed_buckets: [] };
  }
  return { allowed_buckets: result.rows[0].value as string[] };
}

export async function updateConfig(updates: Partial<AppConfig>): Promise<AppConfig> {
  if (updates.allowed_buckets !== undefined) {
    await pool.query(
      `INSERT INTO app_config (key, value, updated_at)
       VALUES ('allowed_buckets', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW()`,
      [JSON.stringify(updates.allowed_buckets)]
    );
  }
  return getConfig();
}

export async function getConfiguredBuckets(): Promise<string[]> {
  const config = await getConfig();
  return config.allowed_buckets;
}

// Initialize default admin user if not exists
let adminInitialized = false;

export async function ensureDefaultAdmin(): Promise<void> {
  if (adminInitialized) return;
  
  try {
    const existing = await getUserByUsername('admin');
    if (!existing) {
      const bcrypt = await import('bcryptjs');
      const hash = bcrypt.hashSync('admin123', 10);
      await createUser('admin', 'admin@example.com', hash, true, null);
      console.log('Default admin user created: admin / admin123');
    }
    adminInitialized = true;
  } catch (error) {
    // Will retry on next call
    console.error('Failed to initialize admin:', error);
  }
}
