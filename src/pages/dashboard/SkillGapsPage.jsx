import { motion } from 'framer-motion';
import { AlertCircle, TrendingUp, CheckCircle, Target, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import './DashboardPages.css';

export default function SkillGapsPage() {
    const { state } = useApp();
    const navigate = useNavigate();
    const hasData = !!state.skillGaps;

    if (!hasData) {
        return (
            <div>
                <div className="page-header">
                    <div>
                        <h1 className="page-title">Skill Gap Intelligence</h1>
                        <p className="page-subtitle">Identify missing and weak skills for your career track</p>
                    </div>
                </div>
                <div className="empty-state-card">
                    <div className="empty-state-icon"><Target size={40} /></div>
                    <h3>No Analysis Yet</h3>
                    <p>Complete a CV analysis first to see your personalized skill gap breakdown.</p>
                    <button className="btn btn-primary btn-lg" onClick={() => navigate('/dashboard/cv-analysis')}>
                        Analyze CV <ArrowRight size={18} />
                    </button>
                </div>
            </div>
        );
    }

    const { critical, improvement, competitive } = state.skillGaps;

    // Skill Heatmap data
    const allSkills = [
        ...critical.map(s => ({ ...s, category: 'Missing' })),
        ...improvement.map(s => ({ ...s, category: 'Improve' })),
        ...competitive.map(s => ({ ...s, category: 'Strong' })),
    ];

    const radarData = state.selectedCareerTrack?.coreSkills.map(skill => {
        const isMatched = state.userSkills.includes(skill);
        return { skill, value: isMatched ? 80 + Math.random() * 20 : 10 + Math.random() * 20 };
    }) || [];

    return (
        <div>
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Skill Gap Intelligence</h1>
                    <p className="page-subtitle">
                        {critical.length} critical gaps • {improvement.length} improvement areas • {competitive.length} advantages
                    </p>
                </div>
            </motion.div>

            {/* Skill Radar */}
            <motion.div
                className="analysis-section"
                style={{ marginBottom: 24 }}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <h3 className="analysis-section-title"><Target size={18} /> Skills Radar</h3>
                <div className="radar-container">
                    <ResponsiveContainer width="100%" height={320}>
                        <RadarChart data={radarData}>
                            <PolarGrid stroke="var(--border-light)" />
                            <PolarAngleAxis dataKey="skill" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                            <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} />
                            <Radar name="Proficiency" dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                        </RadarChart>
                    </ResponsiveContainer>
                </div>
            </motion.div>

            {/* Gap Categories */}
            <div className="skill-gap-grid">
                {/* Critical */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                    <h3 className="skill-gap-section-title" style={{ color: 'var(--danger-500)' }}>
                        <AlertCircle size={20} /> Critical Gaps ({critical.length})
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {critical.map((gap, i) => (
                            <div key={i} className="skill-gap-card" style={{ borderLeft: '3px solid var(--danger-400)' }}>
                                <div className="skill-gap-header">
                                    <span className="skill-gap-name">{gap.skill}</span>
                                    <span className="badge badge-danger">Critical</span>
                                </div>
                                <p className="skill-gap-desc">{gap.description}</p>
                                <div className="skill-gap-impact">
                                    <div className="skill-gap-impact-label">
                                        <span>Impact</span>
                                        <span>{gap.impact}%</span>
                                    </div>
                                    <div className="progress-bar">
                                        <div className="progress-fill" style={{ width: `${gap.impact}%`, background: 'var(--danger-500)' }} />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>

                {/* Improvement */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                    <h3 className="skill-gap-section-title" style={{ color: 'var(--warning-500)' }}>
                        <TrendingUp size={20} /> Improvement Areas ({improvement.length})
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {improvement.length > 0 ? improvement.map((gap, i) => (
                            <div key={i} className="skill-gap-card" style={{ borderLeft: '3px solid var(--warning-400)' }}>
                                <div className="skill-gap-header">
                                    <span className="skill-gap-name">{gap.skill}</span>
                                    <span className="badge badge-warning">Improve</span>
                                </div>
                                <p className="skill-gap-desc">{gap.description}</p>
                                <div className="skill-gap-impact">
                                    <div className="skill-gap-impact-label">
                                        <span>Impact</span>
                                        <span>{gap.impact}%</span>
                                    </div>
                                    <div className="progress-bar">
                                        <div className="progress-fill" style={{ width: `${gap.impact}%`, background: 'var(--warning-500)' }} />
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)', textAlign: 'center', padding: 24 }}>
                                No improvement areas identified
                            </p>
                        )}
                    </div>
                </motion.div>

                {/* Competitive Advantages */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                    <h3 className="skill-gap-section-title" style={{ color: 'var(--accent-500)' }}>
                        <CheckCircle size={20} /> Competitive Advantages ({competitive.length})
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {competitive.length > 0 ? competitive.map((gap, i) => (
                            <div key={i} className="skill-gap-card" style={{ borderLeft: '3px solid var(--accent-400)' }}>
                                <div className="skill-gap-header">
                                    <span className="skill-gap-name">{gap.skill}</span>
                                    <span className="badge badge-success">Strong</span>
                                </div>
                                <p className="skill-gap-desc">{gap.description}</p>
                                <div className="skill-gap-impact">
                                    <div className="skill-gap-impact-label">
                                        <span>Advantage</span>
                                        <span>{gap.impact}%</span>
                                    </div>
                                    <div className="progress-bar">
                                        <div className="progress-fill" style={{ width: `${gap.impact}%`, background: 'var(--accent-500)' }} />
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)', textAlign: 'center', padding: 24 }}>
                                Complete more skills to gain competitive advantages
                            </p>
                        )}
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
