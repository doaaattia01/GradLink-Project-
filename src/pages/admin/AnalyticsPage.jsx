import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import {
    BarChart3, TrendingUp, TrendingDown, Minus
} from 'lucide-react';
import {
    LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import './AdminPages.css';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#06b6d4'];

export default function AnalyticsPage() {
    const { api } = useApp();
    const [overview, setOverview] = useState(null);
    const [userGrowth, setUserGrowth] = useState([]);
    const [trackPop, setTrackPop] = useState([]);
    const [jobData, setJobData] = useState(null);
    const [period, setPeriod] = useState('30');
    const [loading, setLoading] = useState(true);

    useEffect(() => { loadAll(); }, [period]);

    const loadAll = async () => {
        setLoading(true);
        try {
            const [ov, ug, jd] = await Promise.all([
                api.request('/admin/analytics/overview'),
                api.request(`/admin/analytics/users?days=${period}`),
                api.request(`/admin/analytics/jobs?days=${period}`),
            ]);
            if (ov.success) setOverview(ov.overview);
            if (ug.success) {
                const byDate = {};
                (ug.userGrowth || []).forEach(item => {
                    if (!byDate[item._id.date]) byDate[item._id.date] = { date: item._id.date };
                    byDate[item._id.date][item._id.role || 'user'] = item.count;
                });
                setUserGrowth(Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)));
                setTrackPop(ug.trackPopularity || []);
            }
            if (jd.success) setJobData(jd);
        } catch { }
        setLoading(false);
    };

    if (loading) return <div className="admin-loading"><div className="admin-spinner" /></div>;
    const o = overview || {};

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Analytics</h1>
                    <p className="admin-section-subtitle">Deep dive into platform performance</p>
                </div>
                <select className="admin-select" value={period} onChange={e => setPeriod(e.target.value)}>
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                    <option value="90">Last 90 days</option>
                    <option value="365">Last year</option>
                </select>
            </div>

            {/* Key Metrics */}
            <div className="stats-grid">
                <div className="stat-card"><span className="stat-card-label">DAU</span><span className="stat-card-value">{o.dau || 0}</span></div>
                <div className="stat-card"><span className="stat-card-label">MAU</span><span className="stat-card-value">{o.mau || 0}</span></div>
                <div className="stat-card"><span className="stat-card-label">Total Users</span><span className="stat-card-value">{(o.totalUsers || 0).toLocaleString()}</span></div>
                <div className="stat-card"><span className="stat-card-label">Active Jobs</span><span className="stat-card-value">{o.activeJobs || 0}</span></div>
                <div className="stat-card"><span className="stat-card-label">Total Applications</span><span className="stat-card-value">{(o.totalApplications || 0).toLocaleString()}</span></div>
                <div className="stat-card"><span className="stat-card-label">Pass Rate</span><span className="stat-card-value">{o.passRate || 0}%</span></div>
            </div>

            {/* Charts */}
            <div className="charts-grid">
                <div className="chart-panel">
                    <h3 className="chart-panel-title">User Registration Over Time</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <LineChart data={userGrowth}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                            <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} tickFormatter={d => d.slice(5)} />
                            <YAxis tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
                            <Tooltip contentStyle={{ background: 'var(--surface-1)', border: '1px solid var(--border-color)', borderRadius: 8 }} />
                            <Legend />
                            <Line type="monotone" dataKey="user" stroke="#6366f1" strokeWidth={2} dot={false} name="Candidates" />
                            <Line type="monotone" dataKey="recruiter" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Recruiters" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                <div className="chart-panel">
                    <h3 className="chart-panel-title">Career Track Distribution</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                            <Pie data={trackPop.map(t => ({ name: t._id, value: t.count }))} cx="50%" cy="50%" outerRadius={100} innerRadius={55} paddingAngle={3} dataKey="value">
                                {trackPop.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                <div className="chart-panel">
                    <h3 className="chart-panel-title">Job Postings Over Time</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={(jobData?.jobsOverTime || []).map(j => ({ date: j._id, count: j.count }))}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                            <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} tickFormatter={d => d.slice(5)} />
                            <YAxis tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
                            <Tooltip contentStyle={{ background: 'var(--surface-1)', border: '1px solid var(--border-color)', borderRadius: 8 }} />
                            <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Jobs" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                <div className="chart-panel">
                    <h3 className="chart-panel-title">Application Status Breakdown</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                            <Pie data={(jobData?.applicationFunnel || []).map(a => ({ name: a._id, value: a.count }))} cx="50%" cy="50%" outerRadius={100} innerRadius={55} paddingAngle={3} dataKey="value">
                                {(jobData?.applicationFunnel || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                {/* Subscription Breakdown */}
                <div className="chart-panel">
                    <h3 className="chart-panel-title">Subscription Tiers</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={Object.entries(o.usersBySubscription || {}).map(([name, count]) => ({ name: name || 'free', count }))} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                            <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
                            <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-tertiary)' }} width={70} />
                            <Tooltip contentStyle={{ background: 'var(--surface-1)', border: '1px solid var(--border-color)', borderRadius: 8 }} />
                            <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                                {Object.entries(o.usersBySubscription || {}).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* Roles */}
                <div className="chart-panel">
                    <h3 className="chart-panel-title">Users by Role</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                            <Pie data={Object.entries(o.usersByRole || {}).map(([name, count]) => ({ name, value: count }))} cx="50%" cy="50%" outerRadius={100} innerRadius={55} paddingAngle={3} dataKey="value">
                                {Object.entries(o.usersByRole || {}).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
