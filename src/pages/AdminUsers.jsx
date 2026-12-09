import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.js';

const ROLES = ['student', 'admin', 'personnel'];

export default function AdminUsers() {
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [rowError, setRowError] = useState(null);
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    apiRequest('/api/admin/users')
      .then(({ users: list }) => setUsers(list))
      .catch((err) => setLoadError(err.message));
  }, []);

  async function updateUser(id, change) {
    setSavingId(id);
    setRowError(null);
    try {
      const { user } = await apiRequest(`/api/admin/users/${id}`, { method: 'PATCH', body: change });
      setUsers((current) => current.map((u) => (u.id === id ? { ...u, ...user } : u)));
    } catch (err) {
      setRowError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  if (loadError) return <p role="alert" className="error">Could not load users: {loadError}</p>;
  if (!users) return <p role="status">Loading users…</p>;

  return (
    <section>
      <h1>Manage users</h1>
      {rowError && <p role="alert" className="error">{rowError}</p>}
      <table>
        <caption className="sr-only">Users and their roles</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Student ID</th>
            <th scope="col">Role</th>
            <th scope="col">Account</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.display_name}</td>
              <td>{user.school_id ?? '—'}</td>
              <td>
                <label className="sr-only" htmlFor={`role-${user.id}`}>Role for {user.display_name}</label>
                <select
                  id={`role-${user.id}`}
                  value={user.role}
                  disabled={savingId === user.id}
                  onChange={(e) => updateUser(user.id, { role: e.target.value })}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </td>
              <td>
                <button
                  type="button"
                  disabled={savingId === user.id}
                  onClick={() =>
                    updateUser(user.id, {
                      account_status: user.account_status === 'active' ? 'suspended' : 'active',
                    })
                  }
                >
                  {user.account_status === 'active' ? 'Suspend' : 'Reactivate'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
