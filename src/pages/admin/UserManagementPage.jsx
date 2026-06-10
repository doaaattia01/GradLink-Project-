import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import {
    Search, UserCheck, Ban, Eye, ChevronLeft, ChevronRight,
    Shield, MoreVertical, X, Check, Trash2
} from 'lucide-react';
import './AdminPages.css';

export default function UserManagementPage() {
    const { api, addToast, state } = useApp();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [users, setUsers] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
    const [loading, setLoading] = useState(true);
    const [selectedUser, setSelectedUser] = useState(null);
    const [showModal, setShowModal] = useState(null); // 'ban' | 'detail' | null
    const [banReason, setBanReason] = useState('');
    const [actionMenu, setActionMenu] = useState(null);

    const filters = {
        page: searchParams.get('page') || '1',
        role: searchParams.get('role') || '',
        status: searchParams.get('status') || '',
        search: searchParams.get('search') || '',
        sort: searchParams.get('sort') || '-createdAt',
    };

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.page) params.set('page', filters.page);
            if (filters.role) params.set('role', filters.role);
            if (filters.status) params.set('status', filters.status);
            if (filters.search) params.set('search', filters.search);
            if (filters.sort) params.set('sort', filters.sort);
            params.set('limit', '20');

            const data = await api.request(`/admin/users?${params.toString()}`);
            if (data.success) {
                setUsers(data.users);
                setPagination(data.pagination);
            }
        } catch (err) {
            addToast(err.message || 'Failed to load users', 'error');
        } finally {
            setLoading(false);
        }
    }, [filters.page, filters.role, filters.status, filters.search, filters.sort]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    const updateFilter = (key, value) => {
        const next = new URLSearchParams(searchParams);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.set('page', '1');
        setSearchParams(next);
    };

    let searchTimeout;
    const handleSearch = (value) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => updateFilter('search', value), 300);
    };

    const handleBan = async () => {
        if (!selectedUser) return;
        try {
            await api.request(`/admin/users/${selectedUser._id}/ban`, {
                method: 'PUT',
                body: JSON.stringify({ reason: banReason }),
            });
            addToast(`${selectedUser.name} has been banned`, 'success');
            setShowModal(null);
            setBanReason('');
            loadUsers();
        } catch (err) {
            addToast(err.message || 'Failed to ban user', 'error');
        }
    };

    const handleUnban = async (user) => {
        try {
            await api.request(`/admin/users/${user._id}/unban`, { method: 'PUT' });
            addToast(`${user.name} has been unbanned`, 'success');
            loadUsers();
        } catch (err) {
            addToast(err.message || 'Failed to unban user', 'error');
        }
    };

    const handleVerify = async (user) => {
        try {
            await api.request(`/admin/users/${user._id}/verify`, { method: 'PUT' });
            addToast(`${user.name} has been verified`, 'success');
            loadUsers();
        } catch (err) {
            addToast(err.message || 'Failed to verify user', 'error');
        }
    };

    const handleDelete = async (user) => {
        if (!confirm(`Delete ${user.name}? This cannot be undone.`)) return;
        try {
            await api.request(`/admin/users/${user._id}`, { method: 'DELETE' });
            addToast(`${user.name} deleted`, 'success');
            loadUsers();
        } catch (err) {
            addToast(err.message || 'Failed to delete user', 'error');
        }
    };

    const getStatusBadge = (user) => {
        if (user.isBanned) return <span className="status-badge banned">Banned</span>;
        if (!user.isEmailVerified) return <span className="status-badge pending">Unverified</span>;
        return <span className="status-badge active">Active</span>;
    };

    const getRoleBadge = (role) => {
        const map = {
            user: 'status-badge active',
            recruiter: 'status-badge verified',
            admin: 'status-badge flagged',
            super_admin: 'status-badge flagged',
        };
        return <span className={map[role] || 'status-badge'}>{role === 'super_admin' ? 'Super Admin' : role}</span>;
    };

    const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-';

    return (
        <div className="admin-users-page">
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">User Management</h1>
                    <p className="admin-section-subtitle">{pagination.total} total users</p>
                </div>
            </div>

            <div className="admin-table-container">
                <div className="admin-table-header">
                    <span className="admin-table-title">Users</span>
                    <div className="admin-table-actions">
                        <div className="admin-search">
                            <Search size={16} />
                            <input
                                type="text"
                                placeholder="Search name or email..."
                                defaultValue={filters.search}
                                onChange={(e) => handleSearch(e.target.value)}
                            />
                        </div>
                        <select
                            className="admin-select"
                            value={filters.role}
                            onChange={(e) => updateFilter('role', e.target.value)}
                        >
                            <option value="">All Roles</option>
                            <option value="user">User</option>
                            <option value="recruiter">Recruiter</option>
                            <option value="admin">Admin</option>
                        </select>
                        <select
                            className="admin-select"
                            value={filters.status}
                            onChange={(e) => updateFilter('status', e.target.value)}
                        >
                            <option value="">All Status</option>
                            <option value="active">Active</option>
                            <option value="banned">Banned</option>
                            <option value="unverified">Unverified</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="admin-loading"><div className="admin-spinner" /></div>
                ) : users.length === 0 ? (
                    <div className="admin-empty">
                        <Search size={40} />
                        <span className="admin-empty-text">No users found</span>
                    </div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>User</th>
                                        <th>Role</th>
                                        <th>Career Track</th>
                                        <th>Level</th>
                                        <th>Subscription</th>
                                        <th>Status</th>
                                        <th>Joined</th>
                                        <th>Last Active</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map(user => (
                                        <tr key={user._id}>
                                            <td>
                                                <div className="table-user-cell">
                                                    <div className="table-avatar">
                                                        {user.name?.charAt(0)?.toUpperCase() || '?'}
                                                    </div>
                                                    <div>
                                                        <div className="table-user-name">{user.name}</div>
                                                        <div className="table-user-email">{user.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>{getRoleBadge(user.role)}</td>
                                            <td>{user.selectedCareerTrack || '-'}</td>
                                            <td>{user.level || 'Beginner'}</td>
                                            <td style={{ textTransform: 'capitalize' }}>{user.subscription?.tier || 'free'}</td>
                                            <td>{getStatusBadge(user)}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(user.createdAt)}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(user.lastActiveAt)}</td>
                                            <td>
                                                <div style={{ display: 'flex', gap: 4, position: 'relative' }}>
                                                    <button
                                                        className="admin-btn small"
                                                        onClick={() => navigate(`/admin/users/${user._id}`)}
                                                        title="View details"
                                                    >
                                                        <Eye size={14} />
                                                    </button>
                                                    {!user.isEmailVerified && (
                                                        <button
                                                            className="admin-btn small success"
                                                            onClick={() => handleVerify(user)}
                                                            title="Verify email"
                                                        >
                                                            <UserCheck size={14} />
                                                        </button>
                                                    )}
                                                    {user.isBanned ? (
                                                        <button
                                                            className="admin-btn small success"
                                                            onClick={() => handleUnban(user)}
                                                            title="Unban user"
                                                        >
                                                            <Check size={14} />
                                                        </button>
                                                    ) : (
                                                        !['admin', 'super_admin'].includes(user.role) && (
                                                            <button
                                                                className="admin-btn small danger"
                                                                onClick={() => { setSelectedUser(user); setShowModal('ban'); }}
                                                                title="Ban user"
                                                            >
                                                                <Ban size={14} />
                                                            </button>
                                                        )
                                                    )}
                                                    {state.user?.role === 'super_admin' && !['admin', 'super_admin'].includes(user.role) && (
                                                        <button
                                                            className="admin-btn small danger"
                                                            onClick={() => handleDelete(user)}
                                                            title="Delete user"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="admin-pagination">
                            <span className="pagination-info">
                                Showing {((pagination.page - 1) * 20) + 1}–{Math.min(pagination.page * 20, pagination.total)} of {pagination.total}
                            </span>
                            <div className="pagination-buttons">
                                <button
                                    className="pagination-btn"
                                    disabled={pagination.page <= 1}
                                    onClick={() => updateFilter('page', String(pagination.page - 1))}
                                >
                                    <ChevronLeft size={14} />
                                </button>
                                {Array.from({ length: Math.min(pagination.pages, 5) }, (_, i) => {
                                    const p = i + 1;
                                    return (
                                        <button
                                            key={p}
                                            className={`pagination-btn ${pagination.page === p ? 'active' : ''}`}
                                            onClick={() => updateFilter('page', String(p))}
                                        >
                                            {p}
                                        </button>
                                    );
                                })}
                                <button
                                    className="pagination-btn"
                                    disabled={pagination.page >= pagination.pages}
                                    onClick={() => updateFilter('page', String(pagination.page + 1))}
                                >
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Ban Modal */}
            {showModal === 'ban' && selectedUser && (
                <div className="admin-modal-overlay" onClick={() => setShowModal(null)}>
                    <div className="admin-modal" onClick={e => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <h3 className="admin-modal-title">Ban User</h3>
                            <button className="admin-btn icon-only" onClick={() => setShowModal(null)}>
                                <X size={16} />
                            </button>
                        </div>
                        <div className="admin-modal-body">
                            <p style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
                                Are you sure you want to ban <strong>{selectedUser.name}</strong> ({selectedUser.email})?
                            </p>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Reason (optional)</label>
                                <textarea
                                    className="admin-form-textarea"
                                    value={banReason}
                                    onChange={(e) => setBanReason(e.target.value)}
                                    placeholder="Reason for banning this user..."
                                    rows={3}
                                />
                            </div>
                        </div>
                        <div className="admin-modal-footer">
                            <button className="admin-btn" onClick={() => setShowModal(null)}>Cancel</button>
                            <button className="admin-btn danger" onClick={handleBan}>
                                <Ban size={14} /> Ban User
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
