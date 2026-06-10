import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Briefcase, Users, PlusCircle, ArrowRight, Clock,
    CheckCircle, AlertCircle, TrendingUp, Building2,
    MapPin, Eye
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

const fadeUp = {
    hidden: { opacity: 0, y: 15 },
    visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.5 } })
};

export default function RecruiterDashboardPage() {
    const { state, api, addToast } = useApp();
    const navigate = useNavigate();
    const [stats, setStats] = useState(null);
    const [recentJobs, setRecentJobs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [statsData, jobsData] = await Promise.all([
                    api.getRecruiterStats(),
                    api.getMyJobs(),
                ]);
                if (statsData.success) setStats(statsData.stats);
                if (jobsData.success) setRecentJobs(jobsData.jobs.slice(0, 5));
            } catch (err) {
                addToast('Failed to load dashboard data', 'error');
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const statCards = [
        { label: 'Total Jobs', value: stats?.totalJobs || 0, icon: <Briefcase size={22} />, color: '#6366f1', bg: 'rgba(99, 102, 241, 0.12)', onClick: () => navigate('/recruiter/my-jobs') },
        { label: 'Active Jobs', value: stats?.activeJobs || 0, icon: <CheckCircle size={22} />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', onClick: () => navigate('/recruiter/my-jobs') },
        { label: 'Total Applicants', value: stats?.totalApplications || 0, icon: <Users size={22} />, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', onClick: () => navigate('/recruiter/my-jobs') },
        { label: 'Pending Review', value: stats?.pendingApplications || 0, icon: <Clock size={22} />, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)', onClick: () => navigate('/recruiter/inbox') },
    ];

    const locationTypeLabel = (t) => {
        const map = { 'on-site': 'On-site', 'remote': 'Remote', 'hybrid': 'Hybrid' };
        return map[t] || t;
    };

    const experienceLevelLabel = (l) => {
        const map = { student: 'Student', junior: 'Junior', 'mid-level': 'Mid-Level', senior: 'Senior' };
        return map[l] || l;
    };

    return (
        <div className="page-recruiter-dashboard">
            <motion.div className="page-header" initial="hidden" animate="visible" variants={fadeUp}>
                <div>
                    <h1 className="page-title">
                        Recruiter <span className="text-gradient">Dashboard</span> 🏢
                    </h1>
                    <p className="page-subtitle">
                        {state.user?.companyName
                            ? `Managing hiring for ${state.user.companyName}`
                            : 'Post jobs and find the best candidates'}
                    </p>
                </div>
                <button
                    className="btn btn-primary btn-lg"
                    onClick={() => navigate('/recruiter/post-job')}
                >
                    <PlusCircle size={20} /> Post New Job
                </button>
            </motion.div>

            {/* Stats Cards */}
            <motion.div
                className="recruiter-stats-grid"
                initial="hidden"
                animate="visible"
                variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
            >
                {statCards.map((card, i) => (
                    <motion.button key={card.label} type="button" className="recruiter-stat-card" variants={fadeUp} custom={i} onClick={card.onClick} style={{ textAlign: 'left', border: 'none', cursor: 'pointer' }}>
                        <div className="recruiter-stat-icon" style={{ background: card.bg, color: card.color }}>
                            {card.icon}
                        </div>
                        <div className="recruiter-stat-value">{loading ? '—' : card.value}</div>
                        <div className="recruiter-stat-label">{card.label}</div>
                    </motion.button>
                ))}
            </motion.div>

            <div className="dashboard-grid">
                {/* Recent Job Postings */}
                <motion.div
                    className="dash-card dash-card-wide"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                >
                    <div className="recruiter-card-header">
                        <h3 className="dash-card-title"><Briefcase size={18} /> Recent Job Postings</h3>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/recruiter/my-jobs')}>
                            View All <ArrowRight size={14} />
                        </button>
                    </div>

                    {loading ? (
                        <div className="dash-card-empty">Loading...</div>
                    ) : recentJobs.length === 0 ? (
                        <div className="recruiter-empty-state">
                            <div className="recruiter-empty-icon">
                                <Briefcase size={40} />
                            </div>
                            <h3>No Jobs Posted Yet</h3>
                            <p>Create your first job posting to start receiving applications from talented candidates.</p>
                            <button className="btn btn-primary" onClick={() => navigate('/recruiter/post-job')}>
                                <PlusCircle size={18} /> Post Your First Job
                            </button>
                        </div>
                    ) : (
                        <div className="recruiter-jobs-list">
                            {recentJobs.map(job => (
                                <div
                                    key={job._id}
                                    className="recruiter-job-row"
                                    onClick={() => navigate(`/recruiter/my-jobs/${job._id}/applicants`)}
                                >
                                    <div className="recruiter-job-info">
                                        <span className="recruiter-job-title">{job.title}</span>
                                        <div className="recruiter-job-meta">
                                            {job.companyName && (
                                                <span><Building2 size={12} /> {job.companyName}</span>
                                            )}
                                            <span><MapPin size={12} /> {locationTypeLabel(job.locationType)}</span>
                                            <span><TrendingUp size={12} /> {experienceLevelLabel(job.experienceLevel)}</span>
                                        </div>
                                    </div>
                                    <div className="recruiter-job-stats">
                                        <span className={`badge ${job.status === 'active' ? 'badge-success' : 'badge-warning'}`}>
                                            {job.status === 'active' ? 'Active' : job.status}
                                        </span>
                                        <span className="recruiter-applicant-count">
                                            <Users size={14} /> {job.applicantCount || 0}
                                        </span>
                                    </div>
                                    <ArrowRight size={16} className="recruiter-job-arrow" />
                                </div>
                            ))}
                        </div>
                    )}
                </motion.div>

                {/* Quick Actions */}
                <motion.div
                    className="dash-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                >
                    <h3 className="dash-card-title">Quick Actions</h3>
                    <div className="quick-actions-grid">
                        <button className="quick-action" onClick={() => navigate('/recruiter/post-job')}>
                            <div className="quick-action-icon" style={{ background: 'rgba(99, 102, 241, 0.12)', color: '#6366f1' }}>
                                <PlusCircle size={20} />
                            </div>
                            <span>Post New Job</span>
                            <ArrowRight size={14} className="quick-action-arrow" />
                        </button>
                        <button className="quick-action" onClick={() => navigate('/recruiter/my-jobs')}>
                            <div className="quick-action-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
                                <Briefcase size={20} />
                            </div>
                            <span>Manage Jobs</span>
                            <ArrowRight size={14} className="quick-action-arrow" />
                        </button>
                        <button className="quick-action" onClick={() => navigate('/recruiter/inbox')}>
                            <div className="quick-action-icon" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
                                <Users size={20} />
                            </div>
                            <span>Applicant Inbox</span>
                            <ArrowRight size={14} className="quick-action-arrow" />
                        </button>
                    </div>
                </motion.div>

                {/* Tips Card */}
                <motion.div
                    className="dash-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                >
                    <h3 className="dash-card-title"><TrendingUp size={18} /> Hiring Tips</h3>
                    <div className="recruiter-tips">
                        <div className="recruiter-tip">
                            <CheckCircle size={16} className="text-success" />
                            <span>Add specific skills to job posts for better candidate matching</span>
                        </div>
                        <div className="recruiter-tip">
                            <CheckCircle size={16} className="text-success" />
                            <span>Review matched keywords to quickly identify top candidates</span>
                        </div>
                        <div className="recruiter-tip">
                            <CheckCircle size={16} className="text-success" />
                            <span>Use the shortlist feature to organize your top picks</span>
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
