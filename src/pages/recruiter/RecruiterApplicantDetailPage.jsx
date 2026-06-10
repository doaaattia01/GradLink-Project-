import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Mail, Target, Briefcase, GraduationCap, FileText, Loader } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

export default function RecruiterApplicantDetailPage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const { jobId, appId } = useParams();
    const [application, setApplication] = useState(null);
    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            try {
                const data = await api.getJobApplicant(jobId, appId);
                if (data.success) {
                    setApplication(data.application);
                    setJob(data.job);
                }
            } catch (err) {
                addToast(err.message || 'Failed to load applicant profile', 'error');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [jobId, appId]);

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading applicant profile...</p>
            </div>
        );
    }

    if (!application) return null;

    const profile = application.profileSnapshot || {};

    return (
        <div className="page-applicants">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/recruiter/my-jobs/${jobId}/applicants`)} style={{ marginBottom: 8 }}>
                        <ArrowLeft size={16} /> Back to Applicants
                    </button>
                    <h1 className="page-title">{profile.name || 'Applicant Profile'}</h1>
                    <p className="page-subtitle">{job?.title || 'Application'} • ATS {profile.atsScore ?? application.matchScore ?? 0}%</p>
                </div>
            </motion.div>

            <div className="dashboard-grid">
                <div className="settings-card dash-card-wide">
                    <div className="settings-card-header">
                        <Mail size={18} />
                        <h3>Applicant Snapshot</h3>
                    </div>
                    <div className="settings-card-body" style={{ display: 'grid', gap: 12 }}>
                        <div className="settings-row"><span>Name</span><span className="settings-value">{profile.name || '—'}</span></div>
                        <div className="settings-row"><span>Email</span><span className="settings-value">{profile.email || '—'}</span></div>
                        <div className="settings-row"><span>Career Track</span><span className="settings-value">{profile.careerTrack || '—'}</span></div>
                        <div className="settings-row"><span>Level</span><span className="settings-value">{profile.level || '—'}</span></div>
                        <div className="settings-row"><span>ATS Score</span><span className="settings-value">{profile.atsScore ?? application.matchScore ?? 0}%</span></div>
                    </div>
                </div>

                <div className="settings-card">
                    <div className="settings-card-header">
                        <Target size={18} />
                        <h3>Skills</h3>
                    </div>
                    <div className="settings-card-body">
                        <div className="skills-tags">
                            {(profile.skills || []).map((skill) => (
                                <span key={skill} className="skill-tag">{skill}</span>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="settings-card dash-card-wide">
                    <div className="settings-card-header">
                        <Briefcase size={18} />
                        <h3>Experience Summary</h3>
                    </div>
                    <div className="settings-card-body" style={{ display: 'grid', gap: 12 }}>
                        <p>{profile.experience?.summary || 'No experience summary provided.'}</p>
                        {(profile.experience?.details || []).length > 0 && (
                            <ul className="applicant-experience-list">
                                {profile.experience.details.map((item, index) => <li key={index}>{item}</li>)}
                            </ul>
                        )}
                    </div>
                </div>

                <div className="settings-card">
                    <div className="settings-card-header">
                        <GraduationCap size={18} />
                        <h3>Education</h3>
                    </div>
                    <div className="settings-card-body">
                        <ul className="applicant-education-list">
                            {(profile.education || []).map((item, index) => <li key={index}>{item}</li>)}
                        </ul>
                    </div>
                </div>

                <div className="settings-card dash-card-wide">
                    <div className="settings-card-header">
                        <FileText size={18} />
                        <h3>Cover Letter</h3>
                    </div>
                    <div className="settings-card-body">
                        <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                            {application.coverLetter || 'No cover letter submitted.'}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
