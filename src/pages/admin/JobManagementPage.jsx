import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import {
    Search, ChevronLeft, ChevronRight, Check, X, Flag,
    Trash2, Eye, Edit3, AlertTriangle
} from 'lucide-react';
import './AdminPages.css';

export default function JobManagementPage() {
    const { api, addToast, state } = useApp();
    const [searchParams, setSearchParams] = useSearchParams();
    const [jobs, setJobs] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
    const [loading, setLoading] = useState(true);
    const [moderateModal, setModerateModal] = useState(null);
    const [moderateNote, setModerateNote] = useState('');

    const filters = {
        page: searchParams.get('page') || '1',
        status: searchParams.get('status') || '',
        search: searchParams.get('search') || '',
    };

    const loadJobs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.page) params.set('page', filters.page);
            if (filters.status) params.set('status', filters.status);
            if (filters.search) params.set('search', filters.search);
            params.set('limit', '20');

            const data = await api.request(`/admin/jobs?${params.toString()}`);
            if (data.success) {
                setJobs(data.jobs);
                setPagination(data.pagination);
            }
        } catch (err) {
            addToast('Failed to load jobs', 'error');
        } finally {
            setLoading(false);
        }
    }, [filters.page, filters.status, filters.search]);

    useEffect(() => { loadJobs(); }, [loadJobs]);

    const updateFilter = (key, value) => {
        const next = new URLSearchParams(searchParams);
        if (value) next.set(key, value); else next.delete(key);
        if (key !== 'page') next.set('page', '1');
        setSearchParams(next);
    };

    let searchTimeout;
    const handleSearch = (value) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => updateFilter('search', value), 300);
    };

    const handleModerate = async (action) => {
        if (!moderateModal) return;
        try {
            await api.request(`/admin/jobs/${moderateModal._id}/moderate`, {
                method: 'PUT',
                body: JSON.stringify({ action, note: moderateNote }),
            });
            addToast(`Job ${action}d successfully`, 'success');
            setModerateModal(null);
            setModerateNote('');
            loadJobs();
        } catch (err) {
            addToast(err.message || 'Failed to moderate job', 'error');
        }
    };

    const handleDelete = async (job) => {
        if (!confirm(`Delete "${job.title}"? This will also remove all applications.`)) return;
        try {
            await api.request(`/admin/jobs/${job._id}`, { method: 'DELETE' });
            addToast('Job deleted', 'success');
            loadJobs();
        } catch (err) {
            addToast(err.message || 'Failed to delete job', 'error');
        }
    };

    const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-';

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Job Management</h1>
                    <p className="admin-section-subtitle">{pagination.total} total jobs</p>
                </div>
            </div>

            <div className="admin-table-container">
                <div className="admin-table-header">
                    <span className="admin-table-title">Jobs</span>
                    <div className="admin-table-actions">
                        <div className="admin-search">
                            <Search size={16} />
                            <input type="text" placeholder="Search jobs..." defaultValue={filters.search} onChange={(e) => handleSearch(e.target.value)} />
                        </div>
                        <select className="admin-select" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
                            <option value="">All Status</option>
                            <option value="active">Active</option>
                            <option value="pending_review">Pending Review</option>
                            <option value="draft">Draft</option>
                            <option value="rejected">Rejected</option>
                            <option value="flagged">Flagged</option>
                            <option value="closed">Closed</option>
                            <option value="removed">Removed</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="admin-loading"><div className="admin-spinner" /></div>
                ) : jobs.length === 0 ? (
                    <div className="admin-empty"><Search size={40} /><span className="admin-empty-text">No jobs found</span></div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Title</th>
                                        <th>Company</th>
                                        <th>Recruiter</th>
                                        <th>Location</th>
                                        <th>Level</th>
                                        <th>Status</th>
                                        <th>Applicants</th>
                                        <th>Posted</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {jobs.map(job => (
                                        <tr key={job._id}>
                                            <td><strong>{job.title}</strong></td>
                                            <td>{job.companyName || '-'}</td>
                                            <td>{job.recruiter?.name || '-'}</td>
                                            <td style={{ textTransform: 'capitalize' }}>{job.locationType}</td>
                                            <td style={{ textTransform: 'capitalize' }}>{job.experienceLevel}</td>
                                            <td><span className={`status-badge ${job.status}`}>{job.status.replace('_', ' ')}</span></td>
                                            <td>{job.applicantCount || 0}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(job.createdAt)}</td>
                                            <td>
                                                <div style={{ display: 'flex', gap: 4 }}>
                                                    {(job.status === 'pending_review' || job.status === 'flagged') && (
                                                        <>
                                                            <button className="admin-btn small success" onClick={() => { setModerateModal(job); handleModerate.action = 'approve'; }} title="Approve">
                                                                <Check size={14} />
                                                            </button>
                                                            <button className="admin-btn small danger" onClick={() => setModerateModal(job)} title="Moderate">
                                                                <AlertTriangle size={14} />
                                                            </button>
                                                        </>
                                                    )}
                                                    {job.status === 'active' && (
                                                        <button className="admin-btn small" onClick={() => { setModerateModal(job); }} title="Flag">
                                                            <Flag size={14} />
                                                        </button>
                                                    )}
                                                    {state.user?.role === 'super_admin' && (
                                                        <button className="admin-btn small danger" onClick={() => handleDelete(job)} title="Delete">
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
                                <button className="pagination-btn" disabled={pagination.page <= 1} onClick={() => updateFilter('page', String(pagination.page - 1))}>
                                    <ChevronLeft size={14} />
                                </button>
                                {Array.from({ length: Math.min(pagination.pages, 5) }, (_, i) => (
                                    <button key={i + 1} className={`pagination-btn ${pagination.page === i + 1 ? 'active' : ''}`} onClick={() => updateFilter('page', String(i + 1))}>{i + 1}</button>
                                ))}
                                <button className="pagination-btn" disabled={pagination.page >= pagination.pages} onClick={() => updateFilter('page', String(pagination.page + 1))}>
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Moderation Modal */}
            {moderateModal && (
                <div className="admin-modal-overlay" onClick={() => setModerateModal(null)}>
                    <div className="admin-modal" onClick={e => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <h3 className="admin-modal-title">Moderate: {moderateModal.title}</h3>
                            <button className="admin-btn icon-only" onClick={() => setModerateModal(null)}><X size={16} /></button>
                        </div>
                        <div className="admin-modal-body">
                            <p style={{ marginBottom: 8, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                                Current status: <span className={`status-badge ${moderateModal.status}`}>{moderateModal.status.replace('_', ' ')}</span>
                            </p>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Note (optional)</label>
                                <textarea className="admin-form-textarea" value={moderateNote} onChange={e => setModerateNote(e.target.value)} placeholder="Reason for moderation..." rows={3} />
                            </div>
                        </div>
                        <div className="admin-modal-footer">
                            <button className="admin-btn" onClick={() => setModerateModal(null)}>Cancel</button>
                            <button className="admin-btn success" onClick={() => handleModerate('approve')}><Check size={14} /> Approve</button>
                            <button className="admin-btn danger" onClick={() => handleModerate('reject')}><X size={14} /> Reject</button>
                            <button className="admin-btn" style={{ color: '#f97316' }} onClick={() => handleModerate('flag')}><Flag size={14} /> Flag</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
