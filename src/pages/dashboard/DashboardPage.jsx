import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Target, TrendingUp, Award, FileSearch, BookOpen,
    FileText, ArrowRight, Zap, Download, AlertCircle,
    CheckCircle, Clock, Star
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import ScoreRing from '../../components/ScoreRing.jsx';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import './DashboardPages.css';

const fadeUp = {
    hidden: { opacity: 0, y: 15 },
    visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.5 } })
};

export default function DashboardPage() {
    const { state } = useApp();
    const navigate = useNavigate();
    const hasAnalysis = !!state.scores;

    const quickActions = [
        { icon: <FileSearch size={20} />, label: 'Analyze CV', path: '/dashboard/cv-analysis', color: '#6366f1' },
        { icon: <Target size={20} />, label: 'Skill Gaps', path: '/dashboard/skill-gaps', color: '#10b981' },
        { icon: <BookOpen size={20} />, label: 'Learning', path: '/dashboard/learning', color: '#f59e0b' },
        { icon: <FileText size={20} />, label: 'Enhance CV', path: '/dashboard/cv-enhance', color: '#8b5cf6' },
    ];

    const mockHistory = state.scoreHistory.length > 0 ? state.scoreHistory.map((h, i) => ({
        date: new Date(h.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
        score: h.careerReadiness,
        skills: h.skillMatch,
    })) : [
        { date: 'Jan', score: 0, skills: 0 },
    ];

    const badges = [
        { id: 'first_analysis', name: 'First Analysis', icon: '🎯', desc: 'Complete your first CV analysis', unlocked: hasAnalysis },
        { id: 'skill_seeker', name: 'Skill Seeker', icon: '🔍', desc: 'Identify skill gaps', unlocked: !!state.skillGaps },
        { id: 'cv_upgraded', name: 'CV Upgraded', icon: '✨', desc: 'Enhance your CV with AI', unlocked: !!state.enhancedCV },
        { id: 'learner', name: 'Active Learner', icon: '📚', desc: 'Start a learning course', unlocked: state.inProgressCourses.length > 0 },
        { id: 'achiever', name: 'Goal Achiever', icon: '🏆', desc: 'Complete a course', unlocked: state.completedCourses.length > 0 },
        { id: 'dedicated', name: 'Dedicated', icon: '🔥', desc: 'Reach Intermediate level', unlocked: state.level !== 'Beginner' },
    ];

    return (
        <div className="page-dashboard">
            {/* Page Header */}
            <motion.div className="page-header" initial="hidden" animate="visible" variants={fadeUp}>
                <div>
                    <h1 className="page-title">
                        Welcome back, <span className="text-gradient">{state.user?.name}</span> 👋
                    </h1>
                    <p className="page-subtitle">
                        {hasAnalysis
                            ? 'Here\'s your career growth overview'
                            : 'Upload your CV to get started with your career analysis'
                        }
                    </p>
                </div>
                {state.selectedCareerTrack && (
                    <div className="track-badge">
                        <span className="track-icon">{state.selectedCareerTrack.icon}</span>
                        <span>{state.selectedCareerTrack.title}</span>
                    </div>
                )}
            </motion.div>

            {/* Score Cards */}
            <motion.div className="score-cards-grid" initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.08 } } }}>
                <motion.div className="score-card score-card-main" variants={fadeUp}>
                    <div className="score-card-content">
                        <div className="score-card-label">Career Readiness</div>
                        <div className="score-card-desc">Overall score across all metrics</div>
                    </div>
                    <ScoreRing
                        value={state.scores?.careerReadiness || 0}
                        size={100}
                        strokeWidth={8}
                        color="#6366f1"
                    />
                </motion.div>

                <motion.div className="score-card" variants={fadeUp}>
                    <div className="score-card-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
                        <Target size={22} />
                    </div>
                    <div className="score-card-value">{state.scores?.skillMatch || 0}%</div>
                    <div className="score-card-label">Skill Match</div>
                </motion.div>

                <motion.div className="score-card" variants={fadeUp}>
                    <div className="score-card-icon" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
                        <Award size={22} />
                    </div>
                    <div className="score-card-value">{state.scores?.experience || 0}%</div>
                    <div className="score-card-label">Experience</div>
                </motion.div>

                <motion.div className="score-card" variants={fadeUp}>
                    <div className="score-card-icon" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6' }}>
                        <TrendingUp size={22} />
                    </div>
                    <div className="score-card-value">{state.scores?.marketCompetitiveness || 0}%</div>
                    <div className="score-card-label">Market Index</div>
                </motion.div>
            </motion.div>

            {/* Quick Actions */}
            {!hasAnalysis && (
                <motion.div
                    className="empty-state-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                >
                    <div className="empty-state-icon">
                        <FileSearch size={40} />
                    </div>
                    <h3>Start Your Career Analysis</h3>
                    <p>Upload your CV to get AI-powered insights into your career readiness, skill gaps, and personalized recommendations.</p>
                    <button className="btn btn-primary btn-lg" onClick={() => navigate('/dashboard/cv-analysis')}>
                        Upload CV <ArrowRight size={18} />
                    </button>
                </motion.div>
            )}

            <div className="dashboard-grid">
                {/* Quick Actions */}
                <motion.div
                    className="dash-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                >
                    <h3 className="dash-card-title">Quick Actions</h3>
                    <div className="quick-actions-grid">
                        {quickActions.map((action, i) => (
                            <button
                                key={i}
                                className="quick-action"
                                onClick={() => navigate(action.path)}
                            >
                                <div className="quick-action-icon" style={{ background: `${action.color}15`, color: action.color }}>
                                    {action.icon}
                                </div>
                                <span>{action.label}</span>
                                <ArrowRight size={14} className="quick-action-arrow" />
                            </button>
                        ))}
                    </div>
                </motion.div>

                {/* Progress Chart */}
                <motion.div
                    className="dash-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                >
                    <h3 className="dash-card-title">Score History</h3>
                    <div style={{ width: '100%', height: 200 }}>
                        <ResponsiveContainer>
                            <AreaChart data={mockHistory}>
                                <defs>
                                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                                <XAxis dataKey="date" stroke="var(--text-tertiary)" fontSize={12} />
                                <YAxis stroke="var(--text-tertiary)" fontSize={12} domain={[0, 100]} />
                                <Tooltip
                                    contentStyle={{
                                        background: 'var(--surface-1)',
                                        border: '1px solid var(--border-light)',
                                        borderRadius: '8px',
                                        boxShadow: 'var(--shadow-lg)'
                                    }}
                                />
                                <Area type="monotone" dataKey="score" stroke="#6366f1" fill="url(#scoreGrad)" strokeWidth={2} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </motion.div>

                {/* Skills Overview */}
                {hasAnalysis && state.skillGaps && (
                    <motion.div
                        className="dash-card"
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                    >
                        <h3 className="dash-card-title">Skills Overview</h3>
                        <div className="skills-overview-list">
                            {state.skillGaps.critical.slice(0, 3).map((gap, i) => (
                                <div key={i} className="skill-overview-item">
                                    <AlertCircle size={16} className="text-danger" />
                                    <span className="skill-overview-name">{gap.skill}</span>
                                    <span className="badge badge-danger">Critical</span>
                                </div>
                            ))}
                            {state.skillGaps.competitive.slice(0, 3).map((gap, i) => (
                                <div key={i} className="skill-overview-item">
                                    <CheckCircle size={16} className="text-success" />
                                    <span className="skill-overview-name">{gap.skill}</span>
                                    <span className="badge badge-success">Strong</span>
                                </div>
                            ))}
                        </div>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard/skill-gaps')} style={{ marginTop: 12 }}>
                            View All <ArrowRight size={14} />
                        </button>
                    </motion.div>
                )}

                {/* Learning Progress */}
                <motion.div
                    className="dash-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                >
                    <h3 className="dash-card-title">Learning Progress</h3>
                    {state.inProgressCourses.length > 0 || state.completedCourses.length > 0 ? (
                        <div className="learning-summary">
                            <div className="learning-stat">
                                <Clock size={16} />
                                <span>{state.inProgressCourses.length} In Progress</span>
                            </div>
                            <div className="learning-stat">
                                <CheckCircle size={16} />
                                <span>{state.completedCourses.length} Completed</span>
                            </div>
                        </div>
                    ) : (
                        <p className="dash-card-empty">Start courses from Learning Paths to track your progress here.</p>
                    )}
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard/learning')} style={{ marginTop: 12 }}>
                        View Paths <ArrowRight size={14} />
                    </button>
                </motion.div>

                {/* Achievement Badges */}
                <motion.div
                    className="dash-card dash-card-wide"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                >
                    <h3 className="dash-card-title"><Award size={18} /> Achievement Badges</h3>
                    <div className="badges-grid">
                        {badges.map(badge => (
                            <div key={badge.id} className={`badge-item ${badge.unlocked ? 'unlocked' : 'locked'}`}>
                                <span className="badge-item-icon">{badge.icon}</span>
                                <span className="badge-item-name">{badge.name}</span>
                                <span className="badge-item-desc">{badge.desc}</span>
                            </div>
                        ))}
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
