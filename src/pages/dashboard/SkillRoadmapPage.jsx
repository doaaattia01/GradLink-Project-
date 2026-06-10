import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Map, Clock, ChevronRight, CheckCircle, Lock, Zap, Star, BookOpen, ArrowRight, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

// Skill dependency graph per career track
const SKILL_DEPENDENCIES = {
    frontend: {
        'HTML': { deps: [], time: '5h', level: 'Foundational', order: 1 },
        'CSS': { deps: ['HTML'], time: '10h', level: 'Foundational', order: 2 },
        'JavaScript': { deps: ['HTML', 'CSS'], time: '30h', level: 'Core', order: 3 },
        'Responsive Design': { deps: ['CSS'], time: '8h', level: 'Core', order: 4 },
        'Git': { deps: [], time: '6h', level: 'Essential', order: 5 },
        'TypeScript': { deps: ['JavaScript'], time: '20h', level: 'Core', order: 6 },
        'React': { deps: ['JavaScript'], time: '35h', level: 'Core', order: 7 },
        'REST APIs': { deps: ['JavaScript'], time: '10h', level: 'Core', order: 8 },
        'Testing': { deps: ['JavaScript', 'React'], time: '15h', level: 'Advanced', order: 9 },
        'Next.js': { deps: ['React'], time: '20h', level: 'Advanced', order: 10 },
        'Tailwind CSS': { deps: ['CSS'], time: '8h', level: 'Intermediate', order: 11 },
        'GraphQL': { deps: ['REST APIs', 'React'], time: '15h', level: 'Advanced', order: 12 },
        'Docker': { deps: ['Git'], time: '12h', level: 'DevOps', order: 13 },
        'CI/CD': { deps: ['Git', 'Docker'], time: '10h', level: 'DevOps', order: 14 },
    },
    backend: {
        'JavaScript': { deps: [], time: '30h', level: 'Foundational', order: 1 },
        'Git': { deps: [], time: '6h', level: 'Essential', order: 2 },
        'Node.js': { deps: ['JavaScript'], time: '25h', level: 'Core', order: 3 },
        'Express': { deps: ['Node.js'], time: '15h', level: 'Core', order: 4 },
        'REST APIs': { deps: ['Express'], time: '12h', level: 'Core', order: 5 },
        'SQL': { deps: [], time: '20h', level: 'Core', order: 6 },
        'MongoDB': { deps: ['Node.js'], time: '15h', level: 'Core', order: 7 },
        'TypeScript': { deps: ['JavaScript'], time: '20h', level: 'Intermediate', order: 8 },
        'Testing': { deps: ['Node.js'], time: '15h', level: 'Advanced', order: 9 },
        'Docker': { deps: ['Git'], time: '12h', level: 'DevOps', order: 10 },
        'Redis': { deps: ['Node.js'], time: '8h', level: 'Advanced', order: 11 },
        'GraphQL': { deps: ['REST APIs'], time: '15h', level: 'Advanced', order: 12 },
        'Kubernetes': { deps: ['Docker'], time: '20h', level: 'DevOps', order: 13 },
        'CI/CD': { deps: ['Git', 'Docker'], time: '10h', level: 'DevOps', order: 14 },
    },
    fullstack: {
        'HTML': { deps: [], time: '5h', level: 'Foundational', order: 1 },
        'CSS': { deps: ['HTML'], time: '10h', level: 'Foundational', order: 2 },
        'JavaScript': { deps: ['HTML', 'CSS'], time: '30h', level: 'Core', order: 3 },
        'Git': { deps: [], time: '6h', level: 'Essential', order: 4 },
        'React': { deps: ['JavaScript'], time: '35h', level: 'Core', order: 5 },
        'Node.js': { deps: ['JavaScript'], time: '25h', level: 'Core', order: 6 },
        'Express': { deps: ['Node.js'], time: '15h', level: 'Core', order: 7 },
        'REST APIs': { deps: ['Express'], time: '12h', level: 'Core', order: 8 },
        'MongoDB': { deps: ['Node.js'], time: '15h', level: 'Core', order: 9 },
        'TypeScript': { deps: ['JavaScript'], time: '20h', level: 'Intermediate', order: 10 },
        'Docker': { deps: ['Git'], time: '12h', level: 'DevOps', order: 11 },
        'Testing': { deps: ['React', 'Node.js'], time: '15h', level: 'Advanced', order: 12 },
        'Next.js': { deps: ['React'], time: '20h', level: 'Advanced', order: 13 },
        'CI/CD': { deps: ['Git', 'Docker'], time: '10h', level: 'DevOps', order: 14 },
    },
    data: {
        'Python': { deps: [], time: '30h', level: 'Foundational', order: 1 },
        'SQL': { deps: [], time: '20h', level: 'Core', order: 2 },
        'Git': { deps: [], time: '6h', level: 'Essential', order: 3 },
        'Statistics': { deps: ['Python'], time: '25h', level: 'Core', order: 4 },
        'Machine Learning': { deps: ['Python', 'Statistics'], time: '40h', level: 'Core', order: 5 },
        'TensorFlow': { deps: ['Machine Learning'], time: '25h', level: 'Advanced', order: 6 },
        'PyTorch': { deps: ['Machine Learning'], time: '25h', level: 'Advanced', order: 7 },
        'Docker': { deps: ['Git'], time: '12h', level: 'DevOps', order: 8 },
    },
};

const LEVEL_COLORS = {
    'Foundational': { bg: 'rgba(99, 102, 241, 0.1)', border: '#818cf8', text: '#6366f1' },
    'Essential': { bg: 'rgba(16, 185, 129, 0.1)', border: '#34d399', text: '#10b981' },
    'Core': { bg: 'rgba(245, 158, 11, 0.1)', border: '#fbbf24', text: '#f59e0b' },
    'Intermediate': { bg: 'rgba(59, 130, 246, 0.1)', border: '#60a5fa', text: '#3b82f6' },
    'Advanced': { bg: 'rgba(168, 85, 247, 0.1)', border: '#c084fc', text: '#a855f7' },
    'DevOps': { bg: 'rgba(236, 72, 153, 0.1)', border: '#f472b6', text: '#ec4899' },
};

export default function SkillRoadmapPage() {
    const { state } = useApp();
    const [selectedSkill, setSelectedSkill] = useState(null);
    const userSkills = state.userSkills || [];
    const completedCourses = state.completedCourses || [];
    const trackId = state.selectedCareerTrack?.id || 'frontend';

    const roadmap = useMemo(() => {
        const deps = SKILL_DEPENDENCIES[trackId] || SKILL_DEPENDENCIES.frontend;
        return Object.entries(deps)
            .sort(([, a], [, b]) => a.order - b.order)
            .map(([skill, info]) => {
                const isCompleted = userSkills.includes(skill) || completedCourses.some(c => c.skill === skill);
                const depsCompleted = info.deps.every(d =>
                    userSkills.includes(d) || completedCourses.some(c => c.skill === d)
                );
                const isUnlocked = info.deps.length === 0 || depsCompleted;
                return { skill, ...info, isCompleted, isUnlocked, depsCompleted };
            });
    }, [trackId, userSkills, completedCourses]);

    const totalSkills = roadmap.length;
    const completedCount = roadmap.filter(s => s.isCompleted).length;
    const progressPercent = Math.round((completedCount / totalSkills) * 100);
    const totalHours = roadmap.reduce((sum, s) => sum + parseInt(s.time), 0);
    const remainingHours = roadmap.filter(s => !s.isCompleted).reduce((sum, s) => sum + parseInt(s.time), 0);

    const levelGroups = useMemo(() => {
        const groups = {};
        roadmap.forEach(item => {
            if (!groups[item.level]) groups[item.level] = [];
            groups[item.level].push(item);
        });
        return groups;
    }, [roadmap]);

    return (
        <div className="page-roadmap">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title"><Map size={28} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8 }} /> Skill Roadmap</h1>
                    <p className="page-subtitle">Your path from current skills to {state.selectedCareerTrack?.title || 'your goal'}</p>
                </div>
                <div className="track-badge">
                    <span className="track-icon">{state.selectedCareerTrack?.icon || '🎯'}</span>
                    {state.selectedCareerTrack?.title || 'Career Track'}
                </div>
            </motion.div>

            {/* Progress Overview */}
            <motion.div className="roadmap-stats" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <div className="roadmap-stat-card roadmap-stat-main">
                    <div className="roadmap-progress-ring">
                        <svg width="80" height="80" viewBox="0 0 80 80">
                            <circle cx="40" cy="40" r="34" fill="none" stroke="var(--surface-3)" strokeWidth="6" />
                            <circle cx="40" cy="40" r="34" fill="none" stroke="url(#roadmapGrad)" strokeWidth="6"
                                strokeDasharray={`${2 * Math.PI * 34}`}
                                strokeDashoffset={`${2 * Math.PI * 34 * (1 - progressPercent / 100)}`}
                                strokeLinecap="round" style={{ transform: 'rotate(-90deg)', transformOrigin: 'center', transition: 'stroke-dashoffset 1s ease' }} />
                            <defs><linearGradient id="roadmapGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#6366f1" /><stop offset="100%" stopColor="#a855f7" />
                            </linearGradient></defs>
                        </svg>
                        <span className="roadmap-progress-value">{progressPercent}%</span>
                    </div>
                    <div>
                        <div className="roadmap-stat-label">Roadmap Progress</div>
                        <div className="roadmap-stat-detail">{completedCount}/{totalSkills} skills acquired</div>
                    </div>
                </div>
                <div className="roadmap-stat-card">
                    <Clock size={24} style={{ color: 'var(--primary-500)' }} />
                    <div className="roadmap-stat-value">{remainingHours}h</div>
                    <div className="roadmap-stat-label">Remaining</div>
                </div>
                <div className="roadmap-stat-card">
                    <Zap size={24} style={{ color: 'var(--warning-500)' }} />
                    <div className="roadmap-stat-value">{totalHours}h</div>
                    <div className="roadmap-stat-label">Total Path</div>
                </div>
                <div className="roadmap-stat-card">
                    <Star size={24} style={{ color: 'var(--accent-500)' }} />
                    <div className="roadmap-stat-value">{Object.keys(levelGroups).length}</div>
                    <div className="roadmap-stat-label">Phases</div>
                </div>
            </motion.div>

            {/* Roadmap Timeline */}
            <div className="roadmap-timeline">
                {Object.entries(levelGroups).map(([level, skills], groupIdx) => (
                    <motion.div key={level} className="roadmap-phase"
                        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + groupIdx * 0.08 }}>
                        <div className="roadmap-phase-header">
                            <span className="roadmap-phase-badge" style={{
                                background: LEVEL_COLORS[level]?.bg || 'var(--surface-3)',
                                color: LEVEL_COLORS[level]?.text || 'var(--text-primary)',
                                borderColor: LEVEL_COLORS[level]?.border || 'var(--border-default)',
                            }}>
                                {level}
                            </span>
                            <span className="roadmap-phase-count">
                                {skills.filter(s => s.isCompleted).length}/{skills.length} completed
                            </span>
                        </div>
                        <div className="roadmap-nodes">
                            {skills.map((item, idx) => (
                                <motion.div
                                    key={item.skill}
                                    className={`roadmap-node ${item.isCompleted ? 'completed' : ''} ${item.isUnlocked ? 'unlocked' : 'locked'}`}
                                    onClick={() => setSelectedSkill(item)}
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.98 }}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.15 + groupIdx * 0.08 + idx * 0.04 }}
                                >
                                    <div className="roadmap-node-status">
                                        {item.isCompleted ? (
                                            <CheckCircle size={20} className="roadmap-icon-done" />
                                        ) : item.isUnlocked ? (
                                            <div className="roadmap-icon-active" />
                                        ) : (
                                            <Lock size={16} className="roadmap-icon-lock" />
                                        )}
                                    </div>
                                    <div className="roadmap-node-content">
                                        <span className="roadmap-node-name">{item.skill}</span>
                                        <span className="roadmap-node-time"><Clock size={12} /> {item.time}</span>
                                    </div>
                                    <div className="roadmap-node-progress">
                                        <div className="progress-bar" style={{ height: 4 }}>
                                            <div className="progress-fill" style={{ width: item.isCompleted ? '100%' : '0%' }} />
                                        </div>
                                    </div>
                                    {idx < skills.length - 1 && (
                                        <div className="roadmap-connector">
                                            <ArrowRight size={14} />
                                        </div>
                                    )}
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Skill Detail Modal */}
            <AnimatePresence>
                {selectedSkill && (
                    <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setSelectedSkill(null)}>
                        <motion.div className="modal-content roadmap-modal"
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            onClick={e => e.stopPropagation()}>
                            <button className="modal-close" onClick={() => setSelectedSkill(null)}><X size={20} /></button>
                            <div className="roadmap-modal-header">
                                <div className={`roadmap-modal-status ${selectedSkill.isCompleted ? 'done' : selectedSkill.isUnlocked ? 'active' : 'locked'}`}>
                                    {selectedSkill.isCompleted ? <CheckCircle size={28} /> : selectedSkill.isUnlocked ? <Zap size={28} /> : <Lock size={28} />}
                                </div>
                                <h2>{selectedSkill.skill}</h2>
                                <span className="roadmap-phase-badge" style={{
                                    background: LEVEL_COLORS[selectedSkill.level]?.bg,
                                    color: LEVEL_COLORS[selectedSkill.level]?.text,
                                    borderColor: LEVEL_COLORS[selectedSkill.level]?.border,
                                }}>{selectedSkill.level}</span>
                            </div>
                            <div className="roadmap-modal-body">
                                <div className="roadmap-modal-info">
                                    <div className="roadmap-modal-info-item">
                                        <Clock size={16} />
                                        <span>Estimated Time: <strong>{selectedSkill.time}</strong></span>
                                    </div>
                                    <div className="roadmap-modal-info-item">
                                        <Star size={16} />
                                        <span>Status: <strong>{selectedSkill.isCompleted ? '✅ Completed' : selectedSkill.isUnlocked ? '🔓 Ready to Learn' : '🔒 Locked'}</strong></span>
                                    </div>
                                </div>
                                {selectedSkill.deps.length > 0 && (
                                    <div className="roadmap-modal-deps">
                                        <h4>Prerequisites</h4>
                                        <div className="roadmap-deps-list">
                                            {selectedSkill.deps.map(dep => {
                                                const depDone = userSkills.includes(dep) || completedCourses.some(c => c.skill === dep);
                                                return (
                                                    <span key={dep} className={`roadmap-dep-badge ${depDone ? 'done' : ''}`}>
                                                        {depDone ? <CheckCircle size={12} /> : <Lock size={12} />} {dep}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                {!selectedSkill.isCompleted && selectedSkill.isUnlocked && (
                                    <div className="roadmap-modal-action">
                                        <BookOpen size={16} />
                                        <span>Head to <strong>Learning Paths</strong> to start learning {selectedSkill.skill}!</span>
                                    </div>
                                )}
                                {!selectedSkill.isUnlocked && (
                                    <div className="roadmap-modal-locked">
                                        <Lock size={16} />
                                        <span>Complete the prerequisites above to unlock this skill.</span>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
