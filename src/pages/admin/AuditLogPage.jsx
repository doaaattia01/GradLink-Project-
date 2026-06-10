import { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Search, ChevronLeft, ChevronRight, Eye, ScrollText } from 'lucide-react';
import './AdminPages.css';

const ACTION_COLORS = {
    USER_BAN: 'banned', USER_UNBAN: 'active', USER_DELETE: 'banned', USER_UPDATE: 'pending', USER_VERIFY: 'verified',
    JOB_APPROVE: 'active', JOB_REJECT: 'banned', JOB_DELETE: 'banned', JOB_FLAG: 'flagged', JOB_EDIT: 'pending',
    QUESTION_CREATE: 'active', QUESTION_UPDATE: 'pending', QUESTION_DELETE: 'banned',
    MATCHING_CONFIG: 'verified', SYSTEM_CONFIG: 'verified', NOTIFICATION_SEND: 'active',
    LOGIN_SUCCESS: 'active', LOGIN_FAILED: 'banned', RATE_LIMIT_HIT: 'flagged',
    CONTENT_UPDATE: 'pending', INTERVIEW_CONFIG: 'verified',
};

export default function AuditLogPage() {
    const { api } = useApp();
    const [logs, setLogs] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({ action: '', resourceType: '', page: 1 });
    const [detailLog, setDetailLog] = useState(null);

    const loadLogs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', String(filters.page));
            params.set('limit', '30');
            if (filters.action) params.set('action', filters.action);
            if (filters.resourceType) params.set('resourceType', filters.resourceType);

            const data = await api.request(`/admin/logs/audit?${params.toString()}`);
            if (data.success) {
                setLogs(data.logs);
                setPagination(data.pagination);
            }
        } catch { }
        setLoading(false);
    }, [filters]);

    useEffect(() => { loadLogs(); }, [loadLogs]);

    const formatDate = (d) => d ? new Date(d).toLocaleString('en-US', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }) : '-';

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Audit Logs</h1>
                    <p className="admin-section-subtitle">Track all admin actions and system events</p>
                </div>
            </div>

            <div className="admin-table-container">
                <div className="admin-table-header">
                    <span className="admin-table-title">Activity Log</span>
                    <div className="admin-table-actions">
                        <select className="admin-select" value={filters.action} onChange={e => setFilters(f => ({ ...f, action: e.target.value, page: 1 }))}>
                            <option value="">All Actions</option>
                            {Object.keys(ACTION_COLORS).map(a => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
                        </select>
                        <select className="admin-select" value={filters.resourceType} onChange={e => setFilters(f => ({ ...f, resourceType: e.target.value, page: 1 }))}>
                            <option value="">All Resources</option>
                            <option value="user">User</option>
                            <option value="job">Job</option>
                            <option value="question">Question</option>
                            <option value="config">Config</option>
                            <option value="notification">Notification</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="admin-loading"><div className="admin-spinner" /></div>
                ) : logs.length === 0 ? (
                    <div className="admin-empty"><ScrollText size={40} /><span className="admin-empty-text">No audit logs yet</span></div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Timestamp</th>
                                        <th>Actor</th>
                                        <th>Action</th>
                                        <th>Resource</th>
                                        <th>Description</th>
                                        <th>IP</th>
                                        <th>Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.map(log => (
                                        <tr key={log._id}>
                                            <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{formatDate(log.createdAt)}</td>
                                            <td>
                                                <div className="table-user-cell">
                                                    <div className="table-avatar" style={{ width: 26, height: 26, fontSize: '0.65rem' }}>
                                                        {log.actor?.name?.charAt(0)?.toUpperCase() || '?'}
                                                    </div>
                                                    <div style={{ fontSize: '0.82rem' }}>{log.actor?.name || log.actorEmail || 'System'}</div>
                                                </div>
                                            </td>
                                            <td><span className={`status-badge ${ACTION_COLORS[log.action] || 'active'}`}>{log.action.replace(/_/g, ' ')}</span></td>
                                            <td style={{ textTransform: 'capitalize' }}>{log.resourceType}</td>
                                            <td style={{ maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                                                {log.description}
                                            </td>
                                            <td style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>{log.ipAddress || '-'}</td>
                                            <td>
                                                <button className="admin-btn small" onClick={() => setDetailLog(log)}>
                                                    <Eye size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="admin-pagination">
                            <span className="pagination-info">Page {pagination.page} of {pagination.pages} ({pagination.total} entries)</span>
                            <div className="pagination-buttons">
                                <button className="pagination-btn" disabled={pagination.page <= 1} onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}><ChevronLeft size={14} /></button>
                                <button className="pagination-btn" disabled={pagination.page >= pagination.pages} onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}><ChevronRight size={14} /></button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Detail Modal */}
            {detailLog && (
                <div className="admin-modal-overlay" onClick={() => setDetailLog(null)}>
                    <div className="admin-modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <h3 className="admin-modal-title">Log Detail</h3>
                            <button className="admin-btn icon-only" onClick={() => setDetailLog(null)}>×</button>
                        </div>
                        <div className="admin-modal-body" style={{ fontSize: '0.85rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '8px 12px', marginBottom: 16 }}>
                                <span style={{ fontWeight: 600, color: 'var(--text-tertiary)' }}>Action</span>
                                <span className={`status-badge ${ACTION_COLORS[detailLog.action]}`}>{detailLog.action}</span>
                                <span style={{ fontWeight: 600, color: 'var(--text-tertiary)' }}>Actor</span>
                                <span>{detailLog.actor?.name} ({detailLog.actor?.email})</span>
                                <span style={{ fontWeight: 600, color: 'var(--text-tertiary)' }}>Resource</span>
                                <span>{detailLog.resourceType} / {detailLog.resourceId || 'N/A'}</span>
                                <span style={{ fontWeight: 600, color: 'var(--text-tertiary)' }}>Time</span>
                                <span>{formatDate(detailLog.createdAt)}</span>
                                <span style={{ fontWeight: 600, color: 'var(--text-tertiary)' }}>IP</span>
                                <span>{detailLog.ipAddress || 'N/A'}</span>
                            </div>
                            {detailLog.previousState && (
                                <div style={{ marginBottom: 12 }}>
                                    <h4 style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-secondary)' }}>Previous State</h4>
                                    <pre style={{ background: 'var(--surface-2)', padding: 12, borderRadius: 8, overflow: 'auto', maxHeight: 150, fontSize: '0.78rem' }}>
                                        {JSON.stringify(detailLog.previousState, null, 2)}
                                    </pre>
                                </div>
                            )}
                            {detailLog.newState && (
                                <div>
                                    <h4 style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-secondary)' }}>New State</h4>
                                    <pre style={{ background: 'var(--surface-2)', padding: 12, borderRadius: 8, overflow: 'auto', maxHeight: 150, fontSize: '0.78rem' }}>
                                        {JSON.stringify(detailLog.newState, null, 2)}
                                    </pre>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
