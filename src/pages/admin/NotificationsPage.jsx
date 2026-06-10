import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Send, X, Bell, Users, Briefcase, Target } from 'lucide-react';
import './AdminPages.css';

export default function NotificationsPage() {
    const { api, addToast } = useApp();
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showComposer, setShowComposer] = useState(false);
    const [sending, setSending] = useState(false);

    const [form, setForm] = useState({
        title: '', message: '', type: 'announcement', priority: 'normal',
        targetType: 'all', targetValue: [],
        channels: { inApp: true, email: false },
    });

    useEffect(() => { loadNotifications(); }, []);

    const loadNotifications = async () => {
        try {
            const data = await api.request('/admin/notifications');
            if (data.success) setNotifications(data.notifications);
        } catch { }
        setLoading(false);
    };

    const handleSend = async () => {
        if (!form.title.trim() || !form.message.trim()) {
            addToast('Title and message are required', 'error');
            return;
        }
        setSending(true);
        try {
            const data = await api.request('/admin/notifications', {
                method: 'POST',
                body: JSON.stringify(form),
            });
            if (data.success) {
                addToast(`Notification sent to ${data.recipientCount} users`, 'success');
                setShowComposer(false);
                setForm({ title: '', message: '', type: 'announcement', priority: 'normal', targetType: 'all', targetValue: [], channels: { inApp: true, email: false } });
                loadNotifications();
            }
        } catch (err) {
            addToast(err.message || 'Failed to send', 'error');
        } finally {
            setSending(false);
        }
    };

    const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

    const typeIcon = (type) => {
        const map = { announcement: Bell, alert: Target, maintenance: Briefcase, campaign: Users };
        const Icon = map[type] || Bell;
        return <Icon size={16} />;
    };

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Notifications</h1>
                    <p className="admin-section-subtitle">Send targeted notifications to users</p>
                </div>
                <button className="admin-btn primary" onClick={() => setShowComposer(true)}>
                    <Send size={14} /> New Notification
                </button>
            </div>

            {/* Sent Notifications */}
            <div className="admin-table-container">
                <div className="admin-table-header">
                    <span className="admin-table-title">Sent Notifications</span>
                </div>
                {loading ? (
                    <div className="admin-loading"><div className="admin-spinner" /></div>
                ) : notifications.length === 0 ? (
                    <div className="admin-empty"><Bell size={40} /><span className="admin-empty-text">No notifications sent yet</span></div>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Title</th>
                                    <th>Type</th>
                                    <th>Priority</th>
                                    <th>Target</th>
                                    <th>Recipients</th>
                                    <th>Read</th>
                                    <th>Sent By</th>
                                    <th>Sent At</th>
                                </tr>
                            </thead>
                            <tbody>
                                {notifications.map(n => (
                                    <tr key={n._id}>
                                        <td><strong>{n.title}</strong></td>
                                        <td><span className="status-badge active">{n.type}</span></td>
                                        <td><span className={`status-badge ${n.priority === 'urgent' ? 'banned' : n.priority === 'high' ? 'pending' : 'active'}`}>{n.priority}</span></td>
                                        <td style={{ textTransform: 'capitalize' }}>{n.targetType}</td>
                                        <td>{n.recipientCount}</td>
                                        <td>{n.readCount || 0}</td>
                                        <td>{n.sentBy?.name || '-'}</td>
                                        <td style={{ whiteSpace: 'nowrap' }}>{formatDate(n.sentAt)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Composer Modal */}
            {showComposer && (
                <div className="admin-modal-overlay" onClick={() => setShowComposer(false)}>
                    <div className="admin-modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <h3 className="admin-modal-title">📢 Send Notification</h3>
                            <button className="admin-btn icon-only" onClick={() => setShowComposer(false)}><X size={16} /></button>
                        </div>
                        <div className="admin-modal-body">
                            <div className="admin-form-group">
                                <label className="admin-form-label">Title *</label>
                                <input className="admin-form-input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Notification title..." />
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Message *</label>
                                <textarea className="admin-form-textarea" rows={4} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Notification message..." />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Type</label>
                                    <select className="admin-select" style={{ width: '100%' }} value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                                        <option value="announcement">Announcement</option>
                                        <option value="alert">Alert</option>
                                        <option value="maintenance">Maintenance</option>
                                        <option value="campaign">Campaign</option>
                                    </select>
                                </div>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Priority</label>
                                    <select className="admin-select" style={{ width: '100%' }} value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                                        <option value="low">Low</option>
                                        <option value="normal">Normal</option>
                                        <option value="high">High</option>
                                        <option value="urgent">Urgent</option>
                                    </select>
                                </div>
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Target Audience</label>
                                <select className="admin-select" style={{ width: '100%' }} value={form.targetType} onChange={e => setForm(f => ({ ...f, targetType: e.target.value }))}>
                                    <option value="all">All Users</option>
                                    <option value="role">By Role</option>
                                    <option value="career_track">By Career Track</option>
                                    <option value="subscription">By Subscription</option>
                                </select>
                            </div>
                            {form.targetType === 'role' && (
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Select Roles</label>
                                    <div style={{ display: 'flex', gap: 12 }}>
                                        {['user', 'recruiter'].map(role => (
                                            <label key={role} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.85rem' }}>
                                                <input type="checkbox" checked={form.targetValue.includes(role)}
                                                    onChange={e => {
                                                        const next = e.target.checked
                                                            ? [...form.targetValue, role]
                                                            : form.targetValue.filter(r => r !== role);
                                                        setForm(f => ({ ...f, targetValue: next }));
                                                    }}
                                                    style={{ accentColor: 'var(--primary-500)' }} />
                                                {role}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="admin-form-group">
                                <label className="admin-form-label">Channels</label>
                                <div style={{ display: 'flex', gap: 16 }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.85rem' }}>
                                        <input type="checkbox" checked={form.channels.inApp}
                                            onChange={e => setForm(f => ({ ...f, channels: { ...f.channels, inApp: e.target.checked } }))}
                                            style={{ accentColor: 'var(--primary-500)' }} />
                                        In-App
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.85rem' }}>
                                        <input type="checkbox" checked={form.channels.email}
                                            onChange={e => setForm(f => ({ ...f, channels: { ...f.channels, email: e.target.checked } }))}
                                            style={{ accentColor: 'var(--primary-500)' }} />
                                        Email
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div className="admin-modal-footer">
                            <button className="admin-btn" onClick={() => setShowComposer(false)}>Cancel</button>
                            <button className="admin-btn primary" onClick={handleSend} disabled={sending}>
                                <Send size={14} /> {sending ? 'Sending...' : 'Send Notification'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
