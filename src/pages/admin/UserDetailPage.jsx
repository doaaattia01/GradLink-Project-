import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import {
    ArrowLeft, Mail, Calendar, Star, Briefcase, FileText,
    Mic, Shield, Ban, Check, Edit3
} from 'lucide-react';
import './AdminPages.css';

export default function UserDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { api, addToast } = useApp();

    const [user, setUser] = useState(null);
    const [stats, setStats] = useState({});
    const [activity, setActivity] = useState([]);
    const [activeTab, setActiveTab] = useState('activity');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadUser();
    }, [id]);

    const loadUser = async () => {
        try {
            const [detailRes, activityRes] = await Promise.all([
                api.request(`/admin/users/${id}`),
                api.request(`/admin/users/${id}/activity`),
            ]);

            if (detailRes.success) {
                setUser(detailRes.user);
                setStats(detailRes.stats);
            }
            if (activityRes.success) {
                setActivity(activityRes.activity);
            }
        } catch (err) {
            addToast('Failed to load user', 'error');
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="admin-loading"><div className="admin-spinner" /></div>;
    if (!user) return <div className="admin-empty"><span className="admin-empty-text">User not found</span></div>;

    const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', {
        month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }) : '-';

    return (
        <div className="admin-user-detail">
            <button className="admin-btn" onClick={() => navigate('/admin/users')} style={{ marginBottom: 20 }}>
                <ArrowLeft size={16} /> Back to Users
            </button>

            {/* User Header */}
            <div className="chart-panel" style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <div className="table-avatar" style={{ width: 64, height: 64, fontSize: '1.5rem', borderRadius: 14 }}>
                        {user.name?.charAt(0)?.toUpperCase() || '?'}
                    </div>
                    <div style={{ flex: 1 }}>
                        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: 4 }}>{user.name}</h2>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Mail size={14} /> {user.email}
                        </p>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                            <span className={`status-badge ${user.role === 'admin' || user.role === 'super_admin' ? 'flagged' : 'verified'}`}>
                                {user.role === 'super_admin' ? 'Super Admin' : user.role}
                            </span>
                            {user.selectedCareerTrack && (
                                <span className="status-badge active">{user.selectedCareerTrack}</span>
                            )}
                            {user.isBanned ? (
                                <span className="status-badge banned">Banned</span>
                            ) : (
                                <span className="status-badge active">Active</span>
                            )}
                            <span className="status-badge" style={{ background: 'rgba(99, 102, 241, 0.12)', color: '#6366f1' }}>
                                {user.subscription?.tier || 'free'}
                            </span>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button className="admin-btn small" onClick={() => navigate(`/admin/users/${id}/edit`)}>
                            <Edit3 size={14} /> Edit
                        </button>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: 6, marginTop: 16, fontSize: '0.82rem', color: 'var(--text-tertiary)', flexWrap: 'wrap' }}>
                    <span><Calendar size={13} style={{ verticalAlign: -2 }} /> Joined: {formatDate(user.createdAt)}</span>
                    <span>·</span>
                    <span>Last active: {formatDate(user.lastActiveAt)}</span>
                    <span>·</span>
                    <span>Logins: {user.loginCount || 0}</span>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
                <div className="stat-card">
                    <span className="stat-card-label">XP</span>
                    <span className="stat-card-value">{user.xp || 0}</span>
                    <span className="stat-card-trend neutral">{user.level || 'Beginner'}</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">CV Score</span>
                    <span className="stat-card-value">{stats.latestCVScore || '-'}</span>
                    <span className="stat-card-trend neutral">{stats.cvAnalyses || 0} analyses</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Applications</span>
                    <span className="stat-card-value">{stats.applications || 0}</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Interviews</span>
                    <span className="stat-card-value">{stats.interviews || 0}</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Badges</span>
                    <span className="stat-card-value">{user.badges?.length || 0}</span>
                </div>
            </div>

            {/* Tabs */}
            <div className="admin-tabs">
                <button className={`admin-tab ${activeTab === 'activity' ? 'active' : ''}`} onClick={() => setActiveTab('activity')}>
                    Activity Timeline
                </button>
                <button className={`admin-tab ${activeTab === 'badges' ? 'active' : ''}`} onClick={() => setActiveTab('badges')}>
                    Badges ({user.badges?.length || 0})
                </button>
            </div>

            {/* Activity Timeline */}
            {activeTab === 'activity' && (
                <div className="chart-panel">
                    {activity.length > 0 ? (
                        <div className="activity-timeline">
                            {activity.map((item, i) => (
                                <div className="timeline-item" key={i}>
                                    <div className={`timeline-dot ${item.type}`} />
                                    <div className="timeline-content">
                                        <div className="timeline-description">
                                            {item.description}
                                            {item.score !== undefined && (
                                                <span style={{ marginLeft: 8, color: 'var(--primary-400)', fontWeight: 600 }}>
                                                    Score: {item.score}
                                                </span>
                                            )}
                                            {item.status && (
                                                <span className={`status-badge ${item.status}`} style={{ marginLeft: 8 }}>
                                                    {item.status}
                                                </span>
                                            )}
                                        </div>
                                        <div className="timeline-date">{formatDate(item.date)}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="admin-empty">
                            <FileText size={32} />
                            <span className="admin-empty-text">No activity yet</span>
                        </div>
                    )}
                </div>
            )}

            {/* Badges Tab */}
            {activeTab === 'badges' && (
                <div className="chart-panel">
                    {user.badges?.length > 0 ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                            {user.badges.map((badge, i) => (
                                <div key={i} style={{
                                    padding: 14, background: 'var(--surface-2)', borderRadius: 10,
                                    display: 'flex', alignItems: 'center', gap: 10
                                }}>
                                    <span style={{ fontSize: '1.5rem' }}>{badge.icon}</span>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{badge.name}</div>
                                        <div style={{ fontSize: '0.76rem', color: 'var(--text-tertiary)' }}>
                                            {formatDate(badge.earnedAt)}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="admin-empty">
                            <Star size={32} />
                            <span className="admin-empty-text">No badges earned</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
