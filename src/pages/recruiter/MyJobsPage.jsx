import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Briefcase, Users, PlusCircle, ArrowRight, MapPin,
    Building2, TrendingUp, Trash2, Eye, ToggleLeft,
    ToggleRight, Clock, Loader, Bot, Zap, X, CheckCircle, Pencil,
    AlertCircle, Send
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

export default function MyJobsPage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [scoutingId, setScoutingId] = useState(null);
    const [scoutResults, setScoutResults] = useState(null);

    useEffect(() => {
        fetchJobs();
    }, []);

    const fetchJobs = async () => {
        try {
            const data = await api.getMyJobs();
            if (data.success) setJobs(data.jobs);
        } catch (err) {
            addToast('Failed to load jobs', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleStatus = async (jobId, currentStatus) => {
        const newStatus = currentStatus === 'active' ? 'closed' : 'active';
        try {
            const data = await api.updateJob(jobId, { status: newStatus });
            if (data.success) {
                setJobs(prev => prev.map(j =>
                    j._id === jobId ? { ...j, status: newStatus } : j
                ));
                addToast(`Job ${newStatus === 'active' ? 'activated' : 'closed'}`, 'success');
            }
        } catch (err) {
            addToast('Failed to update job status', 'error');
        }
    };

    const handleDelete = async (jobId) => {
        if (!window.confirm('Are you sure you want to delete this job? All applications will also be deleted.')) return;

        setDeletingId(jobId);
        try {
            const data = await api.deleteJob(jobId);
            if (data.success) {
                setJobs(prev => prev.filter(j => j._id !== jobId));
                addToast('Job deleted', 'success');
            }
        } catch (err) {
            addToast('Failed to delete job', 'error');
        } finally {
            setDeletingId(null);
        }
    };

    const handleScout = async (jobId) => {
        setScoutingId(jobId);
        try {
            const data = await api.scoutCandidates(jobId, 60);
            if (data.success) {
                setScoutResults(data);
                if (data.outreachSent > 0) {
                    addToast(`🤖 AI Agent found ${data.outreachSent} matching candidates!`, 'success');
                } else if (data.matchedCount > 0) {
                    addToast('All matching candidates already contacted', 'info');
                } else {
                    addToast('No candidates matched the requirements yet', 'info');
                }
            }
        } catch (err) {
            addToast('AI Scout failed: ' + (err.message || 'Unknown error'), 'error');
        } finally {
            setScoutingId(null);
        }
    };

    const locationTypeLabel = (t) => {
        const map = { 'on-site': 'On-site', 'remote': 'Remote', 'hybrid': 'Hybrid' };
        return map[t] || t;
    };

    const experienceLevelLabel = (l) => {
        const map = { student: 'Student', junior: 'Junior', 'mid-level': 'Mid-Level', senior: 'Senior' };
        return map[l] || l;
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString('en', {
            month: 'short', day: 'numeric', year: 'numeric'
        });
    };

    return (
        <div className="page-my-jobs">
            <motion.div
                className="page-header"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <div>
                    <h1 className="page-title">
                        My <span className="text-gradient">Job Postings</span>
                    </h1>
                    <p className="page-subtitle">
                        Manage your job postings and let AI find top candidates
                    </p>
                </div>
                <button className="btn btn-primary btn-lg" onClick={() => navigate('/recruiter/post-job')}>
                    <PlusCircle size={20} /> Post New Job
                </button>
            </motion.div>

            {loading ? (
                <div className="analyzing-state">
                    <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                    <p>Loading your jobs...</p>
                </div>
            ) : jobs.length === 0 ? (
                <motion.div
                    className="empty-state-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <div className="empty-state-icon">
                        <Briefcase size={40} />
                    </div>
                    <h3>No Jobs Yet</h3>
                    <p>Create your first job posting to attract talented candidates to your team.</p>
                    <button className="btn btn-primary btn-lg" onClick={() => navigate('/recruiter/post-job')}>
                        <PlusCircle size={18} /> Post Your First Job
                    </button>
                </motion.div>
            ) : (
                <motion.div
                    className="my-jobs-list"
                    initial="hidden"
                    animate="visible"
                    variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
                >
                    {jobs.map((job) => (
                        <motion.div
                            key={job._id}
                            className="my-job-card"
                            variants={{
                                hidden: { opacity: 0, y: 15 },
                                visible: { opacity: 1, y: 0 }
                            }}
                        >
                            <div className="my-job-card-header">
                                <div className="my-job-card-info">
                                    <h3 className="my-job-title">{job.title}</h3>
                                    <div className="my-job-meta">
                                        {job.companyName && (
                                            <span><Building2 size={13} /> {job.companyName}</span>
                                        )}
                                        <span><MapPin size={13} /> {locationTypeLabel(job.locationType)}</span>
                                        <span><TrendingUp size={13} /> {experienceLevelLabel(job.experienceLevel)}</span>
                                        <span><Clock size={13} /> {formatDate(job.createdAt)}</span>
                                    </div>
                                </div>
                                <span className={`badge ${job.status === 'active' ? 'badge-success' : 'badge-warning'}`}>
                                    {job.status === 'active' ? 'Active' : 'Closed'}
                                </span>
                            </div>

                            {job.requiredSkills?.length > 0 && (
                                <div className="my-job-skills">
                                    {job.requiredSkills.map(skill => (
                                        <span key={skill} className="job-skill-chip">{skill}</span>
                                    ))}
                                    <span className="job-skill-chip">ATS: {job.atsStrictness || 'balanced'}</span>
                                </div>
                            )}

                            <div className="my-job-card-footer">
                                <button
                                    type="button"
                                    className="my-job-applicant-badge"
                                    style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
                                    onClick={() => navigate(`/recruiter/my-jobs/${job._id}/applicants`)}
                                >
                                    <Users size={16} />
                                    <span>{job.applicantCount || 0} Applicant{(job.applicantCount || 0) !== 1 ? 's' : ''}</span>
                                </button>

                                <div className="my-job-actions">
                                    {/* AI SCOUT BUTTON */}
                                    <button
                                        className="btn btn-sm"
                                        style={{
                                            background: 'linear-gradient(135deg, var(--primary-500), var(--accent-500))',
                                            color: '#fff',
                                            border: 'none',
                                            fontWeight: 600,
                                        }}
                                        onClick={() => handleScout(job._id)}
                                        disabled={scoutingId === job._id}
                                        title="AI Agent scans all candidates and sends personalized outreach"
                                    >
                                        {scoutingId === job._id ? (
                                            <><Loader size={14} className="spin" /> Scouting...</>
                                        ) : (
                                            <><Bot size={14} /> AI Scout</>
                                        )}
                                    </button>
                                    <button
                                        className="btn btn-ghost btn-sm"
                                        onClick={() => handleToggleStatus(job._id, job.status)}
                                        title={job.status === 'active' ? 'Close job' : 'Reactivate job'}
                                    >
                                        {job.status === 'active'
                                            ? <><ToggleRight size={16} /> Close</>
                                            : <><ToggleLeft size={16} /> Activate</>
                                        }
                                    </button>
                                    <button
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => navigate('/recruiter/post-job', { state: { jobId: job._id } })}
                                    >
                                        <Pencil size={16} /> Edit
                                    </button>
                                    <button
                                        className="btn btn-primary btn-sm"
                                        onClick={() => navigate(`/recruiter/my-jobs/${job._id}/applicants`)}
                                    >
                                        <Eye size={16} /> View Applicants
                                    </button>
                                    <button
                                        className="btn btn-ghost btn-sm"
                                        style={{ color: 'var(--danger-500)' }}
                                        onClick={() => handleDelete(job._id)}
                                        disabled={deletingId === job._id}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>
            )}

            {/* Scout Results Modal */}
            <AnimatePresence>
                {scoutResults && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setScoutResults(null)}
                        style={{
                            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            zIndex: 9999, padding: 'var(--space-6)',
                        }}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                background: 'var(--bg-secondary)',
                                borderRadius: 'var(--radius-xl)',
                                border: '1px solid var(--border-primary)',
                                maxWidth: 600, width: '100%', maxHeight: '80vh',
                                overflow: 'auto', padding: 'var(--space-6)',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-5)' }}>
                                <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                                    <Bot size={22} style={{ color: 'var(--primary-500)' }} /> AI Scout Results
                                </h2>
                                <button onClick={() => setScoutResults(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
                                    <X size={20} />
                                </button>
                            </div>

                            <div style={{
                                display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-3)',
                                marginBottom: 'var(--space-5)',
                            }}>
                                <div style={{ textAlign: 'center', padding: 'var(--space-3)', background: 'var(--surface-2)', borderRadius: 'var(--radius-lg)' }}>
                                    <div style={{ fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--primary-500)' }}>{scoutResults.scoutedCount}</div>
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>Scanned</div>
                                </div>
                                <div style={{ textAlign: 'center', padding: 'var(--space-3)', background: 'var(--surface-2)', borderRadius: 'var(--radius-lg)' }}>
                                    <div style={{ fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--warning-500)' }}>{scoutResults.matchedCount}</div>
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>Matched</div>
                                </div>
                                <div style={{ textAlign: 'center', padding: 'var(--space-3)', background: 'var(--surface-2)', borderRadius: 'var(--radius-lg)' }}>
                                    <div style={{ fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--accent-500)' }}>{scoutResults.outreachSent}</div>
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>Contacted</div>
                                </div>
                            </div>

                            {scoutResults.results?.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                                    {scoutResults.results.map((r, idx) => (
                                        <div key={idx} style={{
                                            padding: 'var(--space-4)',
                                            background: 'var(--surface-1)',
                                            borderRadius: 'var(--radius-lg)',
                                            border: '1px solid var(--border-primary)',
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
                                                <strong style={{ fontSize: 'var(--text-sm)' }}>{r.candidate}</strong>
                                                <span className={`badge ${r.status === 'sent' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '11px' }}>
                                                    {r.status === 'sent' ? '✉ Sent' : r.status === 'already_contacted' ? '✓ Already Contacted' : r.status}
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', gap: 'var(--space-3)', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                                <span>Match: <strong style={{ color: 'var(--accent-500)' }}>{r.matchScore}%</strong></span>
                                                {r.interviewScore && (
                                                    <span>Interview: <strong style={{ color: 'var(--primary-500)' }}>{r.interviewScore}%</strong></span>
                                                )}
                                                {r.source && <span>via {r.source === 'ollama' ? '🤖 Ollama AI' : '📝 Template'}</span>}
                                            </div>
                                            {r.messagePreview && (
                                                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 'var(--space-2)', fontStyle: 'italic' }}>
                                                    "{r.messagePreview}"
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--text-tertiary)' }}>
                                    <AlertCircle size={32} style={{ marginBottom: 'var(--space-2)', opacity: 0.5 }} />
                                    <p>No matching candidates found yet. Candidates need to upload their CV and have skills that match your job requirements.</p>
                                </div>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
