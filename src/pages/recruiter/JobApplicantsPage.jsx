import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Users, ArrowLeft, Star, CheckCircle, XCircle,
    Clock, Eye, ChevronDown, ChevronUp, Mail,
    GraduationCap, Briefcase, Target, Award, Loader,
    Filter, Search
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

export default function JobApplicantsPage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const { jobId } = useParams();
    const [job, setJob] = useState(null);
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedApp, setExpandedApp] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [searchKeyword, setSearchKeyword] = useState('');

    useEffect(() => {
        fetchApplicants();
    }, [jobId]);

    const fetchApplicants = async () => {
        try {
            const data = await api.getJobApplicants(jobId);
            if (data.success) {
                setApplications(data.applications);
                setJob(data.job);
            }
        } catch (err) {
            addToast('Failed to load applicants', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleStatusChange = async (appId, newStatus) => {
        try {
            const data = await api.updateApplicationStatus(jobId, appId, newStatus);
            if (data.success) {
                setApplications(prev => prev.map(app =>
                    app._id === appId ? { ...app, status: newStatus } : app
                ));
                addToast(`Application ${newStatus}`, 'success');
            }
        } catch (err) {
            addToast('Failed to update status', 'error');
        }
    };

    // Highlight matching keywords in text
    const highlightKeywords = (text, keywords) => {
        if (!text || !keywords || keywords.length === 0) return text;

        // Combine job required skills + custom search keyword
        const allKeywords = [...keywords];
        if (searchKeyword.trim()) {
            searchKeyword.split(',').forEach(k => {
                if (k.trim()) allKeywords.push(k.trim());
            });
        }

        if (allKeywords.length === 0) return text;

        const escaped = allKeywords.map(k =>
            k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        );
        const pattern = new RegExp(`(${escaped.join('|')})`, 'gi');
        const parts = text.split(pattern);

        return parts.map((part, i) => {
            const isMatch = allKeywords.some(k =>
                part.toLowerCase() === k.toLowerCase()
            );
            if (isMatch) {
                return <mark key={i} className="keyword-highlight">{part}</mark>;
            }
            return part;
        });
    };

    const statusColors = {
        pending: 'badge-warning',
        reviewed: 'badge-primary',
        shortlisted: 'badge-success',
        accepted: 'badge-success',
        rejected: 'badge-danger',
    };

    const statusIcons = {
        pending: <Clock size={14} />,
        reviewed: <Eye size={14} />,
        shortlisted: <Star size={14} />,
        accepted: <CheckCircle size={14} />,
        rejected: <XCircle size={14} />,
    };

    // Filter and sort applications
    const filteredApps = applications
        .filter(app => {
            if (filterStatus !== 'all' && app.status !== filterStatus) return false;
            if (searchKeyword.trim()) {
                const searchLower = searchKeyword.toLowerCase();
                const searchTerms = searchLower.split(',').map(s => s.trim()).filter(Boolean);
                const appSkills = (app.profileSnapshot?.skills || []).map(s => s.toLowerCase());
                const appName = (app.profileSnapshot?.name || '').toLowerCase();
                const hasMatch = searchTerms.some(term =>
                    appSkills.some(skill => skill.includes(term) || term.includes(skill)) ||
                    appName.includes(term)
                );
                return hasMatch;
            }
            return true;
        })
        .sort((a, b) => b.matchScore - a.matchScore);

    const matchScoreColor = (score) => {
        if (score >= 75) return '#10b981';
        if (score >= 50) return '#f59e0b';
        if (score >= 25) return '#f97316';
        return '#ef4444';
    };

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading applicants...</p>
            </div>
        );
    }

    return (
        <div className="page-applicants">
            <motion.div
                className="page-header"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <div>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate('/recruiter/my-jobs')} style={{ marginBottom: 8 }}>
                        <ArrowLeft size={16} /> Back to My Jobs
                    </button>
                    <h1 className="page-title">
                        Applicants for <span className="text-gradient">{job?.title || 'Job'}</span>
                    </h1>
                    <p className="page-subtitle">
                        {applications.length} applicant{applications.length !== 1 ? 's' : ''} • Ranked by skill match
                    </p>
                    {job?.atsStrictnessMeta && (
                        <p className="page-subtitle">
                            ATS Strictness: <strong>{job.atsStrictnessMeta.label}</strong> ({job.atsStrictnessMeta.threshold}%+ preferred)
                        </p>
                    )}
                </div>
            </motion.div>

            {/* Job Required Skills */}
            {job?.requiredSkills?.length > 0 && (
                <motion.div
                    className="applicants-required-skills"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                >
                    <span className="required-skills-label"><Target size={16} /> Required Skills:</span>
                    <div className="required-skills-list">
                        {job.requiredSkills.map(skill => (
                            <span key={skill} className="required-skill-tag">{skill}</span>
                        ))}
                    </div>
                </motion.div>
            )}

            {/* Filters */}
            <motion.div
                className="applicants-filters"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
            >
                <div className="filter-group">
                    <Filter size={16} />
                    <select
                        className="input-field filter-select"
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                    >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                    </select>
                </div>

                <div className="filter-group search-filter">
                    <Search size={16} />
                    <input
                        type="text"
                        className="input-field"
                        placeholder="Search by skills (e.g. Python, Machine Learning, Data Analysis)"
                        value={searchKeyword}
                        onChange={(e) => setSearchKeyword(e.target.value)}
                    />
                </div>
            </motion.div>

            {/* Applicants List */}
            {filteredApps.length === 0 ? (
                <motion.div
                    className="empty-state-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <div className="empty-state-icon">
                        <Users size={40} />
                    </div>
                    <h3>{applications.length === 0 ? 'No Applicants Yet' : 'No Matching Applicants'}</h3>
                    <p>
                        {applications.length === 0
                            ? 'Candidates will appear here once they apply to this position.'
                            : 'Try adjusting your search filters.'}
                    </p>
                </motion.div>
            ) : (
                <motion.div
                    className="applicants-list"
                    initial="hidden"
                    animate="visible"
                    variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
                >
                    {filteredApps.map((app) => {
                        const profile = app.profileSnapshot || {};
                        const isExpanded = expandedApp === app._id;
                        const jobSkills = job?.requiredSkills || [];

                        return (
                            <motion.div
                                key={app._id}
                                className={`applicant-card ${isExpanded ? 'expanded' : ''}`}
                                variants={{
                                    hidden: { opacity: 0, y: 15 },
                                    visible: { opacity: 1, y: 0 }
                                }}
                            >
                                {/* Applicant Header */}
                                <div
                                    className="applicant-header"
                                    onClick={() => setExpandedApp(isExpanded ? null : app._id)}
                                >
                                    <div className="applicant-avatar">
                                        {profile.name?.charAt(0)?.toUpperCase() || '?'}
                                    </div>

                                    <div className="applicant-info">
                                        <div className="applicant-name">{profile.name || 'Unknown'}</div>
                                        <div className="applicant-meta">
                                            <span><Mail size={12} /> {profile.email}</span>
                                            {profile.careerTrack && (
                                                <span><GraduationCap size={12} /> {profile.careerTrack}</span>
                                            )}
                                            <span><Award size={12} /> {profile.level || 'Beginner'}</span>
                                            <span><Target size={12} /> ATS {profile.atsScore ?? app.matchScore ?? 0}%</span>
                                        </div>
                                    </div>

                                    <div className="applicant-match">
                                        <div
                                            className="match-score-ring"
                                            style={{
                                                '--match-color': matchScoreColor(app.matchScore),
                                                '--match-pct': `${app.matchScore}%`,
                                            }}
                                        >
                                            <span className="match-score-value">{app.matchScore}%</span>
                                        </div>
                                        <span className="match-score-label">Match</span>
                                    </div>

                                    <span className={`badge ${statusColors[app.status]}`}>
                                        {statusIcons[app.status]} {app.status}
                                    </span>
                                    {app.belowThreshold && (
                                        <span className="badge badge-warning">Below threshold</span>
                                    )}

                                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                </div>

                                {/* Matched Skills Preview (always visible) */}
                                {app.matchedSkills?.length > 0 && (
                                    <div className="applicant-matched-skills-preview">
                                        <span className="matched-label"><CheckCircle size={12} /> Matched:</span>
                                        {app.matchedSkills.map(skill => (
                                            <span key={skill} className="matched-skill-tag">{skill}</span>
                                        ))}
                                    </div>
                                )}

                                {/* Expanded Details */}
                                {isExpanded && (
                                    <motion.div
                                        className="applicant-details"
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        transition={{ duration: 0.3 }}
                                    >
                                        {/* All Skills */}
                                        <div className="applicant-detail-section">
                                            <h4><Target size={16} /> Skills</h4>
                                            <div className="applicant-skills-grid">
                                                {(profile.skills || []).map(skill => {
                                                    const isMatched = jobSkills.some(js =>
                                                        skill.toLowerCase().includes(js.toLowerCase()) ||
                                                        js.toLowerCase().includes(skill.toLowerCase())
                                                    );
                                                    return (
                                                        <span
                                                            key={skill}
                                                            className={`applicant-skill-tag ${isMatched ? 'matched' : ''}`}
                                                        >
                                                            {isMatched && <CheckCircle size={12} />}
                                                            {highlightKeywords(skill, jobSkills)}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Experience */}
                                        {profile.experience?.summary && (
                                            <div className="applicant-detail-section">
                                                <h4><Briefcase size={16} /> Experience</h4>
                                                <p className="applicant-experience-summary">
                                                    {highlightKeywords(profile.experience.summary, jobSkills)}
                                                </p>
                                                {profile.experience.details?.length > 0 && (
                                                    <ul className="applicant-experience-list">
                                                        {profile.experience.details.map((detail, i) => (
                                                            <li key={i}>{highlightKeywords(detail, jobSkills)}</li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                        )}

                                        {/* Education */}
                                        {profile.education?.length > 0 && (
                                            <div className="applicant-detail-section">
                                                <h4><GraduationCap size={16} /> Education</h4>
                                                <ul className="applicant-education-list">
                                                    {profile.education.map((edu, i) => (
                                                        <li key={i}>{edu}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {/* Cover Letter */}
                                        {app.coverLetter && (
                                            <div className="applicant-detail-section">
                                                <h4>📝 Cover Letter</h4>
                                                <p className="applicant-cover-letter">
                                                    {highlightKeywords(app.coverLetter, jobSkills)}
                                                </p>
                                            </div>
                                        )}

                                        {/* Actions */}
                                        <div className="applicant-actions">
                                            <button
                                                className="btn btn-ghost btn-sm"
                                                onClick={(e) => { e.stopPropagation(); navigate(`/recruiter/my-jobs/${jobId}/applicants/${app._id}`); }}
                                            >
                                                <Eye size={14} /> Open Profile
                                            </button>
                                            {app.status !== 'shortlisted' && (
                                                <button
                                                    className="btn btn-primary btn-sm"
                                                    onClick={(e) => { e.stopPropagation(); handleStatusChange(app._id, 'shortlisted'); }}
                                                >
                                                    <Star size={14} /> Shortlist
                                                </button>
                                            )}
                                            {app.status !== 'reviewed' && app.status !== 'shortlisted' && (
                                                <button
                                                    className="btn btn-secondary btn-sm"
                                                    onClick={(e) => { e.stopPropagation(); handleStatusChange(app._id, 'reviewed'); }}
                                                >
                                                    <Eye size={14} /> Mark Reviewed
                                                </button>
                                            )}
                                            {app.status !== 'accepted' && (
                                                <button
                                                    className="btn btn-secondary btn-sm"
                                                    onClick={(e) => { e.stopPropagation(); handleStatusChange(app._id, 'accepted'); }}
                                                >
                                                    <CheckCircle size={14} /> Accept
                                                </button>
                                            )}
                                            {app.status !== 'rejected' && (
                                                <button
                                                    className="btn btn-ghost btn-sm"
                                                    style={{ color: 'var(--danger-500)' }}
                                                    onClick={(e) => { e.stopPropagation(); handleStatusChange(app._id, 'rejected'); }}
                                                >
                                                    <XCircle size={14} /> Reject
                                                </button>
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </motion.div>
                        );
                    })}
                </motion.div>
            )}
        </div>
    );
}
