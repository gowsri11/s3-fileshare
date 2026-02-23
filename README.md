# S3Lens - S3 Explorer

A Next.js application for exploring S3 buckets with controlled access. Users can browse buckets, navigate directories, and download files.

## Features

- **Authentication**: JWT-based authentication with secure password policies
- **User Management**: Admin panel for managing users and bucket access
- **Bucket Configuration**: Admin-configurable bucket allowlist
- **File Explorer**: Navigate folders with search functionality
- **File Download**: Secure presigned URLs for downloads
- **Audit Logging**: Track admin actions and user activity
- **CSRF Protection**: All mutating operations are CSRF protected

## Tech Stack

- Next.js 14
- PostgreSQL (AWS RDS)
- AWS S3

## Setup

### 1. Database Setup (AWS RDS PostgreSQL)

Create a PostgreSQL database and run the schema:

```bash
psql -h your-rds-endpoint -U postgres -d s3lens -f schema.sql
```

Or run the SQL manually from `schema.sql`.

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Environment Variables

Create a `.env.local` file:

```env
# PostgreSQL (AWS RDS)
DATABASE_URL=postgresql://username:password@your-rds-endpoint:5432/s3lens
DATABASE_SSL=true

# AWS S3
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1

# Security
JWT_SECRET=your-secure-random-key-min-32-chars
CSRF_SECRET=another-secure-random-key
```

### 4. Run Development Server

```bash
pnpm dev
```

Open http://localhost:3000

## Default Admin Account

On first run, a default admin is created:
- **Username**: admin
- **Password**: admin123

⚠️ **Change this password immediately!**

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `DATABASE_SSL` | Enable SSL (set to `false` for local) | No (default: true) |
| `JWT_SECRET` | JWT signing key (32+ chars) | Yes |
| `CSRF_SECRET` | CSRF token signing key | Yes |
| `AWS_ACCESS_KEY_ID` | AWS access key | Yes |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | Yes |
| `AWS_REGION` | AWS region | No (default: us-east-1) |

## Database Connection String Format

```
postgresql://[user]:[password]@[host]:[port]/[database]
```

Example for AWS RDS:
```
DATABASE_URL=postgresql://admin:mypassword@mydb.xxxx.us-east-1.rds.amazonaws.com:5432/s3lens
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user
- `GET /api/auth/csrf` - Get CSRF token

### Users (Admin only)
- `GET /api/users` - List users
- `POST /api/users` - Create user
- `PATCH /api/users/{id}` - Update user
- `DELETE /api/users/{id}` - Delete user

### S3
- `GET /api/s3/buckets` - List allowed buckets
- `GET /api/s3/buckets/{bucket}/objects` - List objects
- `POST /api/s3/download` - Get download URL
- `GET /api/s3/available-buckets` - List all AWS buckets (admin)

### Config (Admin only)
- `GET /api/config` - Get app config
- `PATCH /api/config` - Update config

### Logs (Admin only)
- `GET /api/logs` - Get usage statistics

## Security Features

- Password complexity requirements (8+ chars, upper, lower, number)
- 4-hour JWT token expiry
- CSRF protection on all mutations
- Sanitized error messages
- Audit logging for admin actions

## Production Build

```bash
pnpm build
pnpm start
```

## Docker

```bash
docker build -t s3lens .
docker run -p 3000:3000 --env-file .env.local s3lens
```
