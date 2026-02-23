'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import { UserPublic, DailyStat } from '@/lib/db';

interface AdminClientProps {
  user: UserPublic;
}

export default function AdminClient({ user }: AdminClientProps) {
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [availableBuckets, setAvailableBuckets] = useState<string[]>([]);
  const [allAwsBuckets, setAllAwsBuckets] = useState<string[]>([]);
  const [configuredBuckets, setConfiguredBuckets] = useState<string[]>([]);
  const [stats, setStats] = useState<DailyStat[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'users' | 'stats' | 'settings'>('users');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UserPublic | null>(null);
  const [csrfToken, setCsrfToken] = useState<string>('');
  const router = useRouter();

  // Stats filter state
  const [statsFilters, setStatsFilters] = useState({
    username: '',
    action: '',
    startDate: '',
    endDate: '',
  });

  // Form state
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    is_admin: false,
    allowed_buckets: [] as string[],
    all_buckets: true,
  });

  // Fetch CSRF token
  const fetchCsrfToken = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/csrf');
      if (res.ok) {
        const data = await res.json();
        setCsrfToken(data.token);
      }
    } catch (err) {
      console.error('Failed to fetch CSRF token:', err);
    }
  }, []);

  useEffect(() => {
    fetchCsrfToken();
    loadUsers();
    loadAvailableBuckets();
  }, [fetchCsrfToken]);

  useEffect(() => {
    if (activeTab === 'stats') {
      loadStats();
    } else if (activeTab === 'settings') {
      loadBucketConfig();
    }
  }, [activeTab]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableBuckets = async () => {
    try {
      const res = await fetch('/api/s3/available-buckets');
      const data = await res.json();
      if (res.ok) {
        setAvailableBuckets(data.buckets || []);
      }
    } catch (err) {
      console.error('Failed to load available buckets:', err);
    }
  };

  const loadBucketConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/s3/available-buckets');
      const data = await res.json();
      if (res.ok) {
        setAllAwsBuckets(data.allBuckets || []);
        setConfiguredBuckets(data.configuredBuckets || []);
      }
    } catch (err) {
      console.error('Failed to load bucket config:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statsFilters.username) params.append('username', statsFilters.username);
      if (statsFilters.action) params.append('action', statsFilters.action);
      if (statsFilters.startDate) params.append('startDate', statsFilters.startDate);
      if (statsFilters.endDate) params.append('endDate', statsFilters.endDate);

      const res = await fetch(`/api/logs?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStats(data.stats);
      setActions(data.actions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stats');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          is_admin: formData.is_admin,
          allowed_buckets: formData.all_buckets ? null : formData.allowed_buckets,
          csrf_token: csrfToken,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      setShowCreateForm(false);
      resetForm();
      loadUsers();
      fetchCsrfToken(); // Refresh CSRF token after mutation
    } catch (err) {
      alert('Failed to create user: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      const updates: Record<string, unknown> = {
        is_admin: formData.is_admin,
        allowed_buckets: formData.all_buckets ? null : formData.allowed_buckets,
        csrf_token: csrfToken,
      };
      if (formData.password) {
        updates.password = formData.password;
      }

      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      setEditingUser(null);
      resetForm();
      loadUsers();
      fetchCsrfToken(); // Refresh CSRF token after mutation
    } catch (err) {
      alert('Failed to update user: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  const handleToggleActive = async (userId: number, currentStatus: boolean) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !currentStatus, csrf_token: csrfToken }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      loadUsers();
      fetchCsrfToken(); // Refresh CSRF token after mutation
    } catch (err) {
      alert('Failed to update user: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  const handleDelete = async (userId: number, username: string) => {
    if (!confirm(`Are you sure you want to delete user "${username}"?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': csrfToken },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      loadUsers();
      fetchCsrfToken(); // Refresh CSRF token after mutation
    } catch (err) {
      alert('Failed to delete user: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  const startEditing = (u: UserPublic) => {
    setEditingUser(u);
    setFormData({
      username: u.username,
      email: u.email,
      password: '',
      is_admin: u.is_admin,
      allowed_buckets: u.allowed_buckets || [],
      all_buckets: u.allowed_buckets === null,
    });
    setShowCreateForm(false);
  };

  const resetForm = () => {
    setFormData({
      username: '',
      email: '',
      password: '',
      is_admin: false,
      allowed_buckets: [],
      all_buckets: true,
    });
  };

  const handleBucketToggle = (bucket: string) => {
    setFormData((prev) => ({
      ...prev,
      allowed_buckets: prev.allowed_buckets.includes(bucket)
        ? prev.allowed_buckets.filter((b) => b !== bucket)
        : [...prev.allowed_buckets, bucket],
    }));
  };

  const handleConfigBucketToggle = (bucket: string) => {
    setConfiguredBuckets((prev) =>
      prev.includes(bucket) ? prev.filter((b) => b !== bucket) : [...prev, bucket]
    );
  };

  const saveConfiguredBuckets = async () => {
    try {
      const res = await fetch('/api/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowed_buckets: configuredBuckets, csrf_token: csrfToken }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      alert('Bucket configuration saved!');
      loadAvailableBuckets();
      fetchCsrfToken(); // Refresh CSRF token after mutation
    } catch (err) {
      alert('Failed to save config: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  const clearStatsFilters = () => {
    setStatsFilters({ username: '', action: '', startDate: '', endDate: '' });
  };

  return (
    <div>
      <Header user={user} />
      <main className="main-content">
        <div className="tabs">
          <button className="tab" onClick={() => router.push('/')}>
            Explorer
          </button>
          <button
            className={`tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
          <button
            className={`tab ${activeTab === 'stats' ? 'active' : ''}`}
            onClick={() => setActiveTab('stats')}
          >
            Usage Stats
          </button>
          <button
            className={`tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            Settings
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}

        {activeTab === 'users' && (
          <div className="admin-panel">
            <div className="admin-header">
              <h2>User Management</h2>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setShowCreateForm(true);
                  setEditingUser(null);
                  resetForm();
                }}
              >
                + Add User
              </button>
            </div>

            {(showCreateForm || editingUser) && (
              <form
                className="user-form"
                onSubmit={editingUser ? handleUpdateUser : handleCreateUser}
              >
                <h3>{editingUser ? 'Edit User' : 'Create New User'}</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Username</label>
                    <input
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      required
                      disabled={!!editingUser}
                    />
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      disabled={!!editingUser}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>{editingUser ? 'New Password (leave empty to keep)' : 'Password'}</label>
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required={!editingUser}
                    />
                    {!editingUser && (
                      <small className="password-hint">
                        Min 8 chars, uppercase, lowercase, and number required
                      </small>
                    )}
                  </div>
                  <div className="form-group">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={formData.is_admin}
                        onChange={(e) => setFormData({ ...formData, is_admin: e.target.checked })}
                      />
                      Admin User
                    </label>
                  </div>
                </div>

                <div className="form-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={formData.all_buckets}
                      onChange={(e) => setFormData({ ...formData, all_buckets: e.target.checked })}
                    />
                    Access to all buckets
                  </label>
                </div>

                {!formData.all_buckets && (
                  <div className="form-group">
                    <label>Allowed Buckets</label>
                    <div className="bucket-checkboxes">
                      {availableBuckets.map((bucket) => (
                        <label key={bucket} className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={formData.allowed_buckets.includes(bucket)}
                            onChange={() => handleBucketToggle(bucket)}
                          />
                          {bucket}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="form-actions">
                  <button type="submit" className="btn btn-primary">
                    {editingUser ? 'Update' : 'Create'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowCreateForm(false);
                      setEditingUser(null);
                      resetForm();
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {loading ? (
              <div className="loading">
                <div className="spinner"></div>
                <span>Loading users...</span>
              </div>
            ) : (
              <table className="users-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Role</th>
                    <th>Buckets</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td>{u.username}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge ${u.is_active ? 'badge-active' : 'badge-inactive'}`}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>{u.is_admin && <span className="badge badge-admin">Admin</span>}</td>
                      <td>
                        {u.allowed_buckets === null
                          ? 'All'
                          : u.allowed_buckets.length === 0
                          ? 'None'
                          : u.allowed_buckets.join(', ')}
                      </td>
                      <td>
                        <div className="action-btns">
                          <button className="action-btn" onClick={() => startEditing(u)}>
                            Edit
                          </button>
                          <button
                            className="action-btn"
                            onClick={() => handleToggleActive(u.id, u.is_active)}
                            disabled={u.id === user.id}
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            className="action-btn"
                            onClick={() => handleDelete(u.id, u.username)}
                            disabled={u.id === user.id}
                            style={{ color: '#d32f2f' }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="admin-panel">
            <div className="admin-header">
              <h2>Usage Statistics</h2>
            </div>

            <div className="stats-filters">
              <div className="filter-row">
                <div className="filter-group">
                  <label>Username</label>
                  <input
                    type="text"
                    placeholder="Search by username..."
                    value={statsFilters.username}
                    onChange={(e) => setStatsFilters({ ...statsFilters, username: e.target.value })}
                  />
                </div>
                <div className="filter-group">
                  <label>Action</label>
                  <select
                    value={statsFilters.action}
                    onChange={(e) => setStatsFilters({ ...statsFilters, action: e.target.value })}
                  >
                    <option value="">All Actions</option>
                    {actions.map((action) => (
                      <option key={action} value={action}>
                        {action}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-group">
                  <label>Start Date</label>
                  <input
                    type="date"
                    value={statsFilters.startDate}
                    onChange={(e) => setStatsFilters({ ...statsFilters, startDate: e.target.value })}
                  />
                </div>
                <div className="filter-group">
                  <label>End Date</label>
                  <input
                    type="date"
                    value={statsFilters.endDate}
                    onChange={(e) => setStatsFilters({ ...statsFilters, endDate: e.target.value })}
                  />
                </div>
                <div className="filter-actions">
                  <button className="btn btn-primary" onClick={loadStats}>
                    Search
                  </button>
                  <button className="btn btn-secondary" onClick={clearStatsFilters}>
                    Clear
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="loading">
                <div className="spinner"></div>
                <span>Loading stats...</span>
              </div>
            ) : stats.length === 0 ? (
              <div className="empty-state">No usage data found for the selected filters.</div>
            ) : (
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Count</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((stat, idx) => (
                    <tr key={idx}>
                      <td>{stat.date}</td>
                      <td>{stat.username}</td>
                      <td>
                        <span className={`badge badge-${stat.action === 'login' ? 'active' : 'admin'}`}>
                          {stat.action}
                        </span>
                      </td>
                      <td>{stat.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="admin-panel">
            <div className="admin-header">
              <h2>Settings</h2>
            </div>

            <div className="settings-section">
              <h3>Allowed Buckets</h3>
              <p className="settings-description">
                Select which S3 buckets users can access. Leave all unchecked to allow access to all buckets.
              </p>

              {loading ? (
                <div className="loading">
                  <div className="spinner"></div>
                  <span>Loading buckets...</span>
                </div>
              ) : allAwsBuckets.length === 0 ? (
                <div className="empty-state">No S3 buckets found. Check your AWS credentials.</div>
              ) : (
                <>
                  <div className="bucket-config-list">
                    {allAwsBuckets.map((bucket) => (
                      <label key={bucket} className="checkbox-label bucket-config-item">
                        <input
                          type="checkbox"
                          checked={configuredBuckets.includes(bucket)}
                          onChange={() => handleConfigBucketToggle(bucket)}
                        />
                        {bucket}
                      </label>
                    ))}
                  </div>
                  <div className="settings-actions">
                    <button className="btn btn-primary" onClick={saveConfiguredBuckets}>
                      Save Configuration
                    </button>
                    <span className="settings-note">
                      {configuredBuckets.length === 0
                        ? 'All buckets are accessible'
                        : `${configuredBuckets.length} bucket(s) selected`}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
