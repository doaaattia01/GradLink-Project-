import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Award, Zap, Target, BarChart3, FileText, Loader } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import './DashboardPages.css';

export default function GrowthPage() {
    const { state, api } = useApp();
    const [stats, setStats] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            try {
                const [statsData, historyData] = await Promise.all([
                    api.getGrowthStats(),
                    api.getScoreHistory(),
                ]);

                if (statsData.success) setStats(statsData.stats);
                if (historyData.success) setHistory(historyData.history);
            } catch {
                // Fall back to local state
                setStats({
                    analysesCount: state.scoreHistory.length,
                    completedCourses: state.completedCourses.length,
                    xp: state.xp,
                    level: state.level,
                    badges: state.badges.length,
                    latestScores: state.scores,
                });
                setHistory(state.scoreHistory);
            }
            setLoading(false);
        };

        loadData();
    }, []);

    const levelThresholds = [
        { name: 'Beginner', min: 0, max: 150, color: '#6b7280' },
        { name: 'Intermediate', min: 150, max: 300, color: '#3b82f6' },
        { name: 'Job-Ready', min: 300, max: 500, color: '#10b981' },
        { name: 'Market-Competitive', min: 500, max: 700, color: '#8b5cf6' },
    ];

    const currentLevelInfo = levelThresholds.find(l => l.name === (stats?.level || state.level)) || levelThresholds[0];
    const xpProgress = Math.min(100, (((stats?.xp || state.xp) - currentLevelInfo.min) / (currentLevelInfo.max - currentLevelInfo.min)) * 100);

    const barData = stats?.latestScores || state.scores
        ? [
            { name: 'Readiness', value: (stats?.latestScores || state.scores)?.careerReadiness || 0, fill: '#6366f1' },
            { name: 'Skills', value: (stats?.latestScores || state.scores)?.skillMatch || 0, fill: '#10b981' },
            { name: 'Experience', value: (stats?.latestScores || state.scores)?.experience || 0, fill: '#f59e0b' },
            { name: 'CV Quality', value: (stats?.latestScores || state.scores)?.cvQuality || 0, fill: '#3b82f6' },
            { name: 'Market', value: (stats?.latestScores || state.scores)?.marketCompetitiveness || 0, fill: '#8b5cf6' },
        ]
        : [];

    if (loading) {
        return (
            <div className="page-growth">
                <div className="analyzing-state">
                    <Loader size={40} className="spin" />
                    <h3>Loading Growth Data...</h3>
                </div>
            </div>
        );
    }

    if (!stats?.latestScores && !state.scores) {
        return (
            <div className="page-growth">
                <div className="page-header">
                    <h1 className="page-title">Growth Tracking</h1>
                    <p className="page-subtitle">Monitor your career progression over time</p>
                </div>
                <div className="empty-state">
                    <FileText size={48} />
                    <h3>No Growth Data Yet</h3>
                    <p>Analyze your CV to start tracking your career growth.</p>
                    <a href="/dashboard/cv-analysis" className="btn btn-primary btn-lg">Go to CV Analysis</a>
                </div>
            </div>
        );
    }

    return (
        <div className="page-growth">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <h1 className="page-title">Growth Tracking</h1>
                <p className="page-subtitle">Your career progression at a glance</p>
            </motion.div>

            {/* Level Progress */}
            <motion.div className="growth-level-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="growth-level-header">
                    <span className="growth-level-name" style={{ color: currentLevelInfo.color }}>
                        {currentLevelInfo.name}
                    </span>
                    <span className="growth-level-xp">
                        {stats?.xp || state.xp} / {currentLevelInfo.max} XP
                    </span>
                </div>
                <div className="growth-level-bar">
                    <div className="growth-level-fill" style={{ width: `${xpProgress}%`, background: currentLevelInfo.color }} />
                </div>
                <div className="growth-level-stages">
                    {levelThresholds.map(l => (
                        <span key={l.name} className={l.name === currentLevelInfo.name ? 'active' : ''} style={{ color: l.color }}>
                            {l.name}
                        </span>
                    ))}
                </div>
            </motion.div>

            {/* Stats Grid */}
            <div className="score-cards-grid" style={{ marginBottom: 24 }}>
                <div className="score-card">
                    <Target size={20} style={{ color: 'var(--primary-500)' }} />
                    <div className="score-card-value">{stats?.analysesCount || state.scoreHistory.length}</div>
                    <div className="score-card-label">Analyses Done</div>
                </div>
                <div className="score-card">
                    <Award size={20} style={{ color: '#10b981' }} />
                    <div className="score-card-value">{stats?.completedCourses || state.completedCourses.length}</div>
                    <div className="score-card-label">Courses Done</div>
                </div>
                <div className="score-card">
                    <Zap size={20} style={{ color: '#f59e0b' }} />
                    <div className="score-card-value">{stats?.xp || state.xp}</div>
                    <div className="score-card-label">Total XP</div>
                </div>
                <div className="score-card">
                    <TrendingUp size={20} style={{ color: '#8b5cf6' }} />
                    <div className="score-card-value">{stats?.badges || state.badges.length}</div>
                    <div className="score-card-label">Badges</div>
                </div>
            </div>

            {/* Score History Chart */}
            {history.length > 0 && (
                <motion.div className="chart-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                    <h3 className="chart-title"><TrendingUp size={18} /> Score History</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <AreaChart data={history}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                            <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                            <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 8 }} />
                            <Legend />
                            <Area type="monotone" dataKey="careerReadiness" name="Readiness" stroke="#6366f1" fill="#6366f1" fillOpacity={0.15} strokeWidth={2} />
                            <Area type="monotone" dataKey="skillMatch" name="Skills" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={2} />
                        </AreaChart>
                    </ResponsiveContainer>
                </motion.div>
            )}

            {/* Current Scores Bar Chart */}
            {barData.length > 0 && (
                <motion.div className="chart-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                    <h3 className="chart-title"><BarChart3 size={18} /> Current Scores</h3>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={barData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                            <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                            <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 8 }} />
                            <Bar dataKey="value" radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </motion.div>
            )}
        </div>
    );
}
