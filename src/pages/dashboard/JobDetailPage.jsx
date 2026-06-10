import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Briefcase, MapPin, Building2, TrendingUp, Clock,
    DollarSign, ArrowLeft, Send, Loader, CheckCircle,
    Tag, FileText, GraduationCap, AlertCircle, Brain,
    Zap, Award, RotateCcw
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

const locationTypeLabel = (t) => {
    const map = { 'on-site': 'On-site', 'remote': 'Remote', 'hybrid': 'Hybrid' };
    return map[t] || t;
};

const experienceLevelLabel = (l) => {
    const map = { student: 'Student', junior: 'Junior', 'mid-level': 'Mid-Level', senior: 'Senior' };
    return map[l] || l;
};

const formatSalary = (min, max, currency = 'USD') => {
    if (!min && !max) return null;
    const fmt = (n) => Number(n).toLocaleString();
    if (min && max) return `${currency} ${fmt(min)} – ${fmt(max)}`;
    if (min) return `${currency} ${fmt(min)}+`;
    return `Up to ${currency} ${fmt(max)}`;
};

const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} week${Math.floor(days / 7) > 1 ? 's' : ''} ago`;
    return `${Math.floor(days / 30)} month${Math.floor(days / 30) > 1 ? 's' : ''} ago`;
};

export default function JobDetailPage() {
    const { api, addToast, state } = useApp();
    const navigate = useNavigate();
    const { jobId } = useParams();
    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);
    const [applying, setApplying] = useState(false);
    const [applied, setApplied] = useState(false);
    const [showApplyForm, setShowApplyForm] = useState(false);
    const [coverLetter, setCoverLetter] = useState('');
    const [interviewStatus, setInterviewStatus] = useState(null);

    useEffect(() => {
        fetchJob();
        fetchInterviewStatus();
    }, [jobId]);

    const fetchJob = async () => {
        try {
            const data = await api.getJobDetail(jobId);
            if (data.success) {
                setJob(data.job);
            } else {
                addToast('Job not found', 'error');
                navigate('/dashboard/jobs');
            }
        } catch (err) {
            addToast('Failed to load job details', 'error');
            navigate('/dashboard/jobs');
        } finally {
            setLoading(false);
        }
    };

    const fetchInterviewStatus = async () => {
        try {
            const data = await api.getInterviewStatus(jobId);
            if (data.success) {
                setInterviewStatus(data);
            }
        } catch (e) { /* ignore */ }
    };

    const handleApply = async () => {
        setApplying(true);
        try {
            const userSkills = state.userSkills || [];
            const cvData = state.cvData || {};

            const applicationData = {
                coverLetter,
                skills: userSkills,
                experienceSummary: cvData.experience?.summary || '',
                experienceYears: cvData.experience?.years || 0,
                experienceDetails: cvData.experience?.details || [],
                education: cvData.education || [],
            };

            const data = await api.applyToJob(jobId, applicationData);
            if (data.success) {
                setApplied(true);
                setShowApplyForm(false);
                addToast('Application submitted successfully! 🎉', 'success');
            }
        } catch (err) {
            if (err.message?.includes('already applied')) {
                setApplied(true);
                addToast('You have already applied for this job', 'info');
            } else {
                addToast(err.message || 'Failed to submit application', 'error');
            }
        } finally {
            setApplying(false);
        }
    };

    // Check which of the user's skills match the job
    const userSkills = state.userSkills || [];
    const matchedSkills = job?.requiredSkills?.filter(reqSkill =>
        userSkills.some(us =>
            us.toLowerCase().includes(reqSkill.toLowerCase()) ||
            reqSkill.toLowerCase().includes(us.toLowerCase())
        )
    ) || [];
    const matchPct = job?.requiredSkills?.length
        ? Math.round((matchedSkills.length / job.requiredSkills.length) * 100)
        : 0;

    // Interview gating
    const interviewUnlocked = matchPct >= 60;
    const interviewPassed = interviewStatus?.status === 'passed';
    const interviewFailed = interviewStatus?.status === 'failed';
    const interviewInProgress = interviewStatus?.status === 'in_progress';
    const canRetry = interviewFailed && interviewStatus?.retryAvailableAt
        ? new Date() >= new Date(interviewStatus.retryAvailableAt)
        : true;
    const hoursUntilRetry = interviewFailed && interviewStatus?.retryAvailableAt
        ? Math.max(0, Math.ceil((new Date(interviewStatus.retryAvailableAt) - new Date()) / (1000 * 60 * 60)))
        : 0;

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading job details...</p>
            </div>
        );
    }

    if (!job) return null;

    const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);

    return (
        <div className="page-job-detail">
            <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <button className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard/jobs')} style={{ marginBottom: 'var(--space-4)' }}>
                    <ArrowLeft size={16} /> Back to Job Board
                </button>
            </motion.div>

            <div className="job-detail-layout">
                {/* Main Column */}
                <motion.div
                    className="job-detail-main"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                >
                    {/* Header */}
                    <div className="job-detail-card">
                        <div className="job-detail-header">
                            <div className="job-detail-company-icon">
                                <Building2 size={28} />
                            </div>
                            <div>
                                <h1 className="job-detail-title">{job.title}</h1>
                                <div className="job-detail-meta">
                                    {job.companyName && (
                                        <span><Building2 size={14} /> {job.companyName}</span>
                                    )}
                                    {job.location && (
                                        <span><MapPin size={14} /> {job.location}</span>
                                    )}
                                    <span><Clock size={14} /> {timeAgo(job.createdAt)}</span>
                                </div>
                            </div>
                        </div>

                        <div className="job-detail-badges">
                            <span className="badge badge-primary">
                                <MapPin size={11} /> {locationTypeLabel(job.locationType)}
                            </span>
                            <span className="badge badge-success">
                                <GraduationCap size={11} /> {experienceLevelLabel(job.experienceLevel)}
                            </span>
                            {job.atsStrictnessMeta && (
                                <span className="badge badge-warning">
                                    ATS {job.atsStrictnessMeta.label} ({job.atsStrictnessMeta.threshold}%+)
                                </span>
                            )}
                            {salary && (
                                <span className="badge badge-warning">
                                    <DollarSign size={11} /> {salary}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Description */}
                    <div className="job-detail-card">
                        <h3 className="job-detail-section-title">
                            <FileText size={18} /> Job Description
                        </h3>
                        <div className="job-detail-description">
                            {job.description.split('\n').map((para, i) => (
                                <p key={i}>{para}</p>
                            ))}
                        </div>
                    </div>

                    {/* Required Skills */}
                    {job.requiredSkills?.length > 0 && (
                        <div className="job-detail-card">
                            <h3 className="job-detail-section-title">
                                <Tag size={18} /> Required Skills
                            </h3>
                            <div className="job-detail-skills">
                                {job.requiredSkills.map(skill => {
                                    const isMatched = matchedSkills.includes(skill);
                                    return (
                                        <span
                                            key={skill}
                                            className={`job-detail-skill ${isMatched ? 'matched' : ''}`}
                                        >
                                            {isMatched && <CheckCircle size={12} />}
                                            {skill}
                                        </span>
                                    );
                                })}
                            </div>
                            {userSkills.length > 0 && (
                                <div className="job-detail-match-info">
                                    <div className="job-detail-match-bar">
                                        <div
                                            className="job-detail-match-fill"
                                            style={{
                                                width: `${matchPct}%`,
                                                background: matchPct >= 75 ? 'var(--accent-500)' :
                                                    matchPct >= 50 ? 'var(--warning-500)' :
                                                        'var(--danger-500)'
                                            }}
                                        />
                                    </div>
                                    <span className="job-detail-match-text">
                                        {matchedSkills.length}/{job.requiredSkills.length} skills matched ({matchPct}%)
                                    </span>
                                </div>
                            )}
                        </div>
                    )}
                </motion.div>

                {/* Sidebar */}
                <motion.div
                    className="job-detail-sidebar"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                >
                    {/* Apply Card */}
                    <div className="job-detail-card job-apply-card">
                        {applied ? (
                            <div className="job-applied-state">
                                <div className="job-applied-icon">
                                    <CheckCircle size={32} />
                                </div>
                                <h3>Application Submitted!</h3>
                                <p>The recruiter will review your profile. Good luck! 🍀</p>
                            </div>
                        ) : showApplyForm ? (
                            <div className="job-apply-form">
                                <h3 className="job-apply-form-title">Apply to this Position</h3>

                                {userSkills.length > 0 && (
                                    <div className="job-apply-match-preview">
                                        <span className="job-apply-match-label">
                                            Your Skill Match: <strong style={{
                                                color: matchPct >= 75 ? 'var(--accent-500)' :
                                                    matchPct >= 50 ? 'var(--warning-500)' :
                                                        'var(--danger-500)'
                                            }}>{matchPct}%</strong>
                                        </span>
                                    </div>
                                )}

                                {userSkills.length === 0 && (
                                    <div className="job-apply-warning">
                                        <AlertCircle size={16} />
                                        <span>Upload your CV first for better skill matching!</span>
                                    </div>
                                )}

                                <div className="form-field">
                                    <label className="form-label">Cover Letter (Optional)</label>
                                    <textarea
                                        className="input-field"
                                        placeholder="Tell the recruiter why you're a great fit for this role..."
                                        value={coverLetter}
                                        onChange={(e) => setCoverLetter(e.target.value)}
                                        rows={5}
                                        style={{ resize: 'vertical' }}
                                    />
                                </div>

                                <div className="job-apply-actions">
                                    <button
                                        className="btn btn-secondary"
                                        onClick={() => setShowApplyForm(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        className="btn btn-primary"
                                        onClick={handleApply}
                                        disabled={applying}
                                    >
                                        {applying ? (
                                            <><Loader size={16} className="spin" /> Submitting...</>
                                        ) : (
                                            <><Send size={16} /> Submit Application</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <h3 className="job-apply-title">Interested in this role?</h3>
                                <p className="job-apply-desc">
                                    Submit your application now. The practical interview can still strengthen your profile, but it is not required to apply.
                                </p>
                                <button
                                    className="btn btn-primary btn-lg job-apply-btn"
                                    onClick={() => setShowApplyForm(true)}
                                >
                                    <Send size={18} /> Apply Now
                                </button>
                            </>
                        )}
                    </div>

                    {/* ===== PRACTICAL INTERVIEW CTA ===== */}
                    <div className="job-detail-card" style={{ position: 'relative', overflow: 'hidden' }}>
                        {interviewPassed ? (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '2.5rem', marginBottom: 'var(--space-3)' }}>✅</div>
                                <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
                                    Interview Passed!
                                </h3>
                                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', marginBottom: 'var(--space-3)' }}>
                                    You scored {interviewStatus.finalScore}% — great job!
                                </p>
                                <div style={{
                                    display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)',
                                    padding: 'var(--space-2) var(--space-4)',
                                    background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(6,182,212,0.15))',
                                    border: '1px solid rgba(16,185,129,0.3)', borderRadius: 'var(--radius-full)',
                                    fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--accent-600)',
                                }}>
                                    <Award size={16} /> Interview Verified
                                </div>
                            </div>
                        ) : interviewInProgress ? (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '2rem', marginBottom: 'var(--space-3)' }}>⏳</div>
                                <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
                                    Interview In Progress
                                </h3>
                                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', marginBottom: 'var(--space-4)' }}>
                                    You have an unfinished interview. Continue where you left off.
                                </p>
                                <button
                                    className="btn btn-primary"
                                    style={{ width: '100%' }}
                                    onClick={() => navigate(`/dashboard/jobs/${jobId}/interview?match=${matchPct}`)}
                                >
                                    <RotateCcw size={16} /> Resume Interview
                                </button>
                            </div>
                        ) : interviewUnlocked ? (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ marginBottom: 'var(--space-3)' }}>
                                    <Brain size={36} style={{ color: 'var(--primary-500)' }} />
                                </div>
                                <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
                                    Practical Interview
                                </h3>
                                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', marginBottom: 'var(--space-4)' }}>
                                    {interviewFailed && !canRetry
                                        ? `Retry available in ${hoursUntilRetry}h. Last score: ${interviewStatus.finalScore}%`
                                        : interviewFailed
                                        ? `Previous attempt: ${interviewStatus.finalScore}%. Ready to retry!`
                                        : 'Take a hands-on practical interview to prove your skills and stand out.'
                                    }
                                </p>
                                <button
                                    className="btn btn-primary"
                                    style={{ width: '100%' }}
                                    onClick={() => navigate(`/dashboard/jobs/${jobId}/interview?match=${matchPct}`)}
                                    disabled={interviewFailed && !canRetry}
                                >
                                    {interviewFailed && !canRetry ? (
                                        <><Clock size={16} /> Cooldown Active</>
                                    ) : interviewFailed ? (
                                        <><RotateCcw size={16} /> Retry Interview</>
                                    ) : (
                                        <><Zap size={16} /> Start Interview</>
                                    )}
                                </button>
                            </div>
                        ) : (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '2.5rem', marginBottom: 'var(--space-3)', opacity: 0.5 }}>🔒</div>
                                <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
                                    Interview Locked
                                </h3>
                                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', lineHeight: 1.6 }}>
                                    Improve your profile to unlock the practical interview.
                                    <br />
                                    <strong style={{ color: 'var(--text-secondary)' }}>
                                        Minimum 60% match required (you have {matchPct}%)
                                    </strong>
                                </p>
                                <div style={{
                                    width: '100%', height: 6, background: 'var(--surface-3)',
                                    borderRadius: 'var(--radius-full)', marginTop: 'var(--space-4)', overflow: 'hidden'
                                }}>
                                    <div style={{
                                        width: `${matchPct}%`, height: '100%',
                                        background: matchPct >= 50 ? 'var(--warning-500)' : 'var(--danger-500)',
                                        borderRadius: 'var(--radius-full)', transition: 'width 0.8s ease'
                                    }} />
                                </div>
                                <button
                                    className="btn btn-secondary"
                                    style={{ width: '100%', marginTop: 'var(--space-4)' }}
                                    onClick={() => navigate('/dashboard/cv-analysis')}
                                >
                                    <TrendingUp size={16} /> Improve Profile
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Your Match */}
                    {userSkills.length > 0 && job.requiredSkills?.length > 0 && (
                        <div className="job-detail-card">
                            <h3 className="job-detail-section-title">
                                <TrendingUp size={18} /> Your Match
                            </h3>
                            <div className="job-match-details">
                                <div className="job-match-score" style={{
                                    color: matchPct >= 75 ? 'var(--accent-500)' :
                                        matchPct >= 50 ? 'var(--warning-500)' :
                                            'var(--danger-500)'
                                }}>
                                    {matchPct}%
                                </div>
                                <div className="job-match-breakdown">
                                    {matchedSkills.length > 0 && (
                                        <div>
                                            <span className="job-match-label text-success">✓ You have:</span>
                                            <div className="job-match-skill-list">
                                                {matchedSkills.map(s => (
                                                    <span key={s} className="badge badge-success">{s}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {job.requiredSkills.filter(s => !matchedSkills.includes(s)).length > 0 && (
                                        <div style={{ marginTop: 'var(--space-3)' }}>
                                            <span className="job-match-label text-danger">✗ Missing:</span>
                                            <div className="job-match-skill-list">
                                                {job.requiredSkills.filter(s => !matchedSkills.includes(s)).map(s => (
                                                    <span key={s} className="badge badge-danger">{s}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </div>
    );
}
