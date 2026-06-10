import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import {
    Users, Briefcase, AlertTriangle, Bell, TrendingUp,
    TrendingDown, Minus, Activity, BarChart3, Target
} from 'lucide-react';
import {
    BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import './AdminPages.css';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#06b6d4'];

export default function AdminDashboardPage() {
    const { api } = useApp();
    const navigate = useNavigate();
    const [overview, setOverview] = useState(null);
    const [userGrowth, setUserGrowth] = useState([]);
    const [trackPopularity, setTrackPopularity] = useState([]);
    const [jobAnalytics, setJobAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadDashboard();
    }, []);

    const loadDashboard = async () => {
        try {
            const [overviewRes, usersRes, jobsRes] = await Promise.all([
                api.request('/admin/analytics/overview'),
                api.request('/admin/analytics/users?days=30'),
                api.request('/admin/analytics/jobs?days=30'),
            ]);

            if (overviewRes.success) setOverview(overviewRes.overview);
            if (usersRes.success) {
                setUserGrowth(processGrowthData(usersRes.userGrowth));
                setTrackPopularity(usersRes.trackPopularity || []);
            }
            if (jobsRes.success) setJobAnalytics(jobsRes);
        } catch (err) {
            console.error('Dashboard load error:', err);
        } finally {
            setLoading(false);
        }
    };

    const processGrowthData = (raw) => {
        const byDate = {};
        raw.forEach(item => {
            if (!byDate[item._id.date]) byDate[item._id.date] = { date: item._id.date };
            byDate[item._id.date][item._id.role || 'user'] = item.count;
        });
        return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
    };

    const TrendIcon = ({ value }) => {
        if (value > 0) return <TrendingUp size={14} />;
        if (value < 0) return <TrendingDown size={14} />;
        return <Minus size={14} />;
    };

    const trendClass = (value) => value > 0 ? 'up' : value < 0 ? 'down' : 'neutral';

    if (loading) {
        return <div className="admin-loading"><div className="admin-spinner" /></div>;
    }

    const o = overview || {};

    const funnelData = jobAnalytics?.applicationFunnel?.map(f => ({
        name: f._id,
        value: f.count
    })) || [];

    return (
        <div className="admin-dashboard-page">
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Dashboard</h1>
                    <p className="admin-section-subtitle">Platform overview and key metrics</p>
                </div>
            </div>

            {/* Key Stats */}
            <div className="stats-grid">
                <div className="stat-card">
                    <span className="stat-card-label">Daily Active Users</span>
                    <span className="stat-card-value">{(o.dau || 0).toLocaleString()}</span>
                    <span className={`stat-card-trend ${trendClass(o.dauTrend)}`}>
                        <TrendIcon value={o.dauTrend || 0} />
                        {Math.abs(o.dauTrend || 0)}% vs yesterday
                    </span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Monthly Active</span>
                    <span className="stat-card-value">{(o.mau || 0).toLocaleString()}</span>
                    <span className="stat-card-trend neutral">Last 30 days</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Total Users</span>
                    <span className="stat-card-value">{(o.totalUsers || 0).toLocaleString()}</span>
                    <span className={`stat-card-trend up`}>
                        <TrendingUp size={14} />
                        +{o.newUsersToday || 0} today
                    </span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Active Jobs</span>
                    <span className="stat-card-value">{(o.activeJobs || 0).toLocaleString()}</span>
                    <span className="stat-card-trend neutral">of {o.totalJobs || 0} total</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Applications Today</span>
                    <span className="stat-card-value">{(o.applicationsToday || 0).toLocaleString()}</span>
                    <span className={`stat-card-trend ${trendClass(o.appTrend)}`}>
                        <TrendIcon value={o.appTrend || 0} />
                        {Math.abs(o.appTrend || 0)}%
                    </span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Interview Pass Rate</span>
                    <span className="stat-card-value">{o.passRate || 0}%</span>
                    <span className="stat-card-trend neutral">{o.interviewsCompleted || 0} completed</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Conversion Rate</span>
                    <span className="stat-card-value">{o.conversionRate || 0}%</span>
                    <span className="stat-card-trend neutral">Shortlisted / Applied</span>
                </div>
                <div className="stat-card">
                    <span className="stat-card-label">Avg Match Score</span>
                    <span className="stat-card-value">{o.avgMatchScore || 0}</span>
                    <span className="stat-card-trend neutral">Across all applications</span>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="quick-actions">
                <div className="quick-action-card" onClick={() => navigate('/admin/jobs?status=pending_review')}>
                    <div className="quick-action-icon jobs">
                        <Briefcase size={20} />
                    </div>
                    <div>
                        <div className="quick-action-count">{o.pendingJobs || 0}</div>
                        <div className="quick-action-label">Pending Reviews</div>
                    </div>
                </div>
                <div className="quick-action-card" onClick={() => navigate('/admin/jobs?status=flagged')}>
                    <div className="quick-action-icon flagged">
                        <AlertTriangle size={20} />
                    </div>
                    <div>
                        <div className="quick-action-count">{o.flaggedJobs || 0}</div>
                        <div className="quick-action-label">Flagged Items</div>
                    </div>
                </div>
                <div className="quick-action-card" onClick={() => navigate('/admin/users?status=banned')}>
                    <div className="quick-action-icon users">
                        <Users size={20} />
                    </div>
                    <div>
                        <div className="quick-action-count">{o.bannedUsers || 0}</div>
                        <div className="quick-action-label">Banned Users</div>
                    </div>
                </div>
                <div className="quick-action-card" onClick={() => navigate('/admin/notifications')}>
                    <div className="quick-action-icon notify">
                        <Bell size={20} />
                    </div>
                    <div>
                        <div className="quick-action-label">Send Notification</div>
                    </div>
                </div>
            </div>

            {/* Charts */}
            <div className="charts-grid">
                {/* User Growth */}
                <div className="chart-panel">
                    <div className="chart-panel-header">
                        <h3 className="chart-panel-title">User Growth (30 days)</h3>
                    </div>
                    {userGrowth.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                            <LineChart data={userGrowth}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }}
                                    tickFormatter={d => d.slice(5)}
                                />
                                <YAxis tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
                                <Tooltip
                                    contentStyle={{
                                        background: 'var(--surface-1)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 8,
                                        fontSize: 12
                                    }}
                                />
                                <Legend />
                                <Line type="monotone" dataKey="user" stroke="#6366f1" strokeWidth={2} dot={false} name="Candidates" />
                                <Line type="monotone" dataKey="recruiter" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Recruiters" />
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="admin-empty"><Activity size={32} /><span className="admin-empty-text">No data yet</span></div>
                    )}
                </div>

                {/* Career Track Popularity */}
                <div className="chart-panel">
                    <div className="chart-panel-header">
                        <h3 className="chart-panel-title">Career Track Popularity</h3>
                    </div>
                    {trackPopularity.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                            <PieChart>
                                <Pie
                                    data={trackPopularity.map(t => ({ name: t._id, value: t.count }))}
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={90}
                                    innerRadius={50}
                                    paddingAngle={3}
                                    dataKey="value"
                                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                                    labelLine={false}
                                >
                                    {trackPopularity.map((_, i) => (
                                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="admin-empty"><Target size={32} /><span className="admin-empty-text">No data yet</span></div>
                    )}
                </div>

                {/* Jobs Over Time */}
                <div className="chart-panel">
                    <div className="chart-panel-header">
                        <h3 className="chart-panel-title">Job Postings (30 days)</h3>
                    </div>
                    {jobAnalytics?.jobsOverTime?.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={jobAnalytics.jobsOverTime.map(j => ({ date: j._id, count: j.count }))}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} tickFormatter={d => d.slice(5)} />
                                <YAxis tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
                                <Tooltip
                                    contentStyle={{
                                        background: 'var(--surface-1)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 8, fontSize: 12
                                    }}
                                />
                                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="Jobs Posted" />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="admin-empty"><BarChart3 size={32} /><span className="admin-empty-text">No data yet</span></div>
                    )}
                </div>

                {/* Application Funnel */}
                <div className="chart-panel">
                    <div className="chart-panel-header">
                        <h3 className="chart-panel-title">Application Funnel</h3>
                    </div>
                    {funnelData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={funnelData} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                                <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
                                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} width={80} />
                                <Tooltip
                                    contentStyle={{
                                        background: 'var(--surface-1)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 8, fontSize: 12
                                    }}
                                />
                                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                    {funnelData.map((_, i) => (
                                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="admin-empty"><BarChart3 size={32} /><span className="admin-empty-text">No data yet</span></div>
                    )}
                </div>
            </div>
        </div>
    );
}
