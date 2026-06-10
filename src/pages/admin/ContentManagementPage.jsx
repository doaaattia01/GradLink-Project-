import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Edit3, Save, X } from 'lucide-react';
import './AdminPages.css';

export default function ContentManagementPage() {
    const { api, addToast } = useApp();
    const [tracks, setTracks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});

    useEffect(() => { loadTracks(); }, []);

    const loadTracks = async () => {
        try {
            const data = await api.request('/admin/content/career-tracks');
            if (data.success) setTracks(data.tracks);
        } catch { }
        setLoading(false);
    };

    const handleEdit = (track) => {
        setEditing(track.id || track._id);
        setForm({
            title: track.title,
            description: track.description || '',
            icon: track.icon || '',
            coreSkills: (track.coreSkills || []).join(', '),
            optionalSkills: (track.optionalSkills || []).join(', '),
            isActive: track.isActive !== false,
            marketDemand: track.marketDemand || 'high',
        });
    };

    const handleSave = async () => {
        try {
            await api.request(`/admin/content/career-tracks/${editing}`, {
                method: 'PUT',
                body: JSON.stringify({
                    ...form,
                    coreSkills: form.coreSkills.split(',').map(s => s.trim()).filter(Boolean),
                    optionalSkills: form.optionalSkills.split(',').map(s => s.trim()).filter(Boolean),
                }),
            });
            addToast('Career track updated', 'success');
            setEditing(null);
            loadTracks();
        } catch (err) {
            addToast(err.message || 'Failed to update', 'error');
        }
    };

    if (loading) return <div className="admin-loading"><div className="admin-spinner" /></div>;

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Content Management</h1>
                    <p className="admin-section-subtitle">Manage career tracks and learning content</p>
                </div>
            </div>

            <div className="admin-table-container">
                <div className="admin-table-header">
                    <span className="admin-table-title">Career Tracks</span>
                </div>
                {tracks.length === 0 ? (
                    <div className="admin-empty"><span className="admin-empty-text">No career tracks configured</span></div>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Track</th>
                                    <th>Core Skills</th>
                                    <th>Optional Skills</th>
                                    <th>Demand</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tracks.map(track => (
                                    <tr key={track._id || track.id}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                                                <span style={{ fontSize: '1.2rem' }}>{track.icon}</span>
                                                {track.title}
                                            </div>
                                        </td>
                                        <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                                            {(track.coreSkills || []).join(', ')}
                                        </td>
                                        <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                                            {(track.optionalSkills || []).join(', ')}
                                        </td>
                                        <td><span className={`status-badge ${track.marketDemand === 'high' ? 'active' : track.marketDemand === 'medium' ? 'pending' : 'inactive'}`}>{track.marketDemand || 'N/A'}</span></td>
                                        <td><span className={`status-badge ${track.isActive !== false ? 'active' : 'inactive'}`}>{track.isActive !== false ? 'Active' : 'Inactive'}</span></td>
                                        <td>
                                            <button className="admin-btn small" onClick={() => handleEdit(track)}><Edit3 size={14} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Edit Modal */}
            {editing && (
                <div className="admin-modal-overlay" onClick={() => setEditing(null)}>
                    <div className="admin-modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <h3 className="admin-modal-title">Edit Career Track</h3>
                            <button className="admin-btn icon-only" onClick={() => setEditing(null)}><X size={16} /></button>
                        </div>
                        <div className="admin-modal-body">
                            <div className="admin-form-group">
                                <label className="admin-form-label">Title</label>
                                <input className="admin-form-input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Description</label>
                                <textarea className="admin-form-textarea" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Core Skills (comma-separated)</label>
                                <input className="admin-form-input" value={form.coreSkills} onChange={e => setForm(f => ({ ...f, coreSkills: e.target.value }))} />
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Optional Skills (comma-separated)</label>
                                <input className="admin-form-input" value={form.optionalSkills} onChange={e => setForm(f => ({ ...f, optionalSkills: e.target.value }))} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Market Demand</label>
                                    <select className="admin-select" style={{ width: '100%' }} value={form.marketDemand} onChange={e => setForm(f => ({ ...f, marketDemand: e.target.value }))}>
                                        <option value="high">High</option>
                                        <option value="medium">Medium</option>
                                        <option value="low">Low</option>
                                    </select>
                                </div>
                                <div className="admin-form-group">
                                    <label className="admin-form-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 24 }}>
                                        <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} style={{ accentColor: 'var(--primary-500)' }} />
                                        Active
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div className="admin-modal-footer">
                            <button className="admin-btn" onClick={() => setEditing(null)}>Cancel</button>
                            <button className="admin-btn primary" onClick={handleSave}><Save size={14} /> Save</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
