import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Briefcase, DollarSign, MapPin, GraduationCap,
    FileText, Tag, X, Plus, ArrowRight, Loader, ArrowLeft,
    Building2
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

const INITIAL_FORM = {
    title: '',
    description: '',
    salaryMin: '',
    salaryMax: '',
    salaryCurrency: 'USD',
    locationType: 'remote',
    experienceLevel: 'junior',
    requiredSkills: [],
    companyName: '',
    location: '',
    atsStrictness: 'balanced',
};

export default function PostJobPage() {
    const { api, addToast, state } = useApp();
    const navigate = useNavigate();
    const location = useLocation();
    const editingJobId = location.state?.jobId || null;

    const [loading, setLoading] = useState(false);
    const [bootLoading, setBootLoading] = useState(!!editingJobId);
    const [skillInput, setSkillInput] = useState('');
    const [errors, setErrors] = useState({});
    const [form, setForm] = useState({
        ...INITIAL_FORM,
        companyName: state.user?.companyName || '',
    });

    useEffect(() => {
        if (!editingJobId) return;
        const loadJob = async () => {
            try {
                const data = await api.getMyJob(editingJobId);
                if (data.success && data.job) {
                    setForm({
                        title: data.job.title || '',
                        description: data.job.description || '',
                        salaryMin: data.job.salaryMin || '',
                        salaryMax: data.job.salaryMax || '',
                        salaryCurrency: data.job.salaryCurrency || 'USD',
                        locationType: data.job.locationType || 'remote',
                        experienceLevel: data.job.experienceLevel || 'junior',
                        requiredSkills: data.job.requiredSkills || [],
                        companyName: data.job.companyName || state.user?.companyName || '',
                        location: data.job.location || '',
                        atsStrictness: data.job.atsStrictness || 'balanced',
                    });
                }
            } catch (err) {
                addToast(err.message || 'Failed to load job for editing', 'error');
            } finally {
                setBootLoading(false);
            }
        };
        loadJob();
    }, [editingJobId]);

    const heading = editingJobId ? 'Edit Job Posting' : 'Post Job Offer';
    const submitLabel = editingJobId ? 'Save Changes' : 'Publish Job';

    const validateForm = () => {
        const nextErrors = {};
        if (!form.title.trim()) nextErrors.title = 'Job title is required';
        else if (form.title.trim().length < 5) nextErrors.title = 'Job title must be at least 5 characters';

        if (!form.description.trim()) nextErrors.description = 'Job description is required';
        else if (form.description.trim().length < 100) nextErrors.description = 'Job description must be at least 100 characters';

        if (!form.requiredSkills.length) nextErrors.requiredSkills = 'Add at least 1 requirement';
        if (!form.location.trim()) nextErrors.location = 'Location is required';

        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleChange = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
        setErrors((prev) => ({ ...prev, [field]: '' }));
    };

    const addSkill = () => {
        const skill = skillInput.trim();
        if (skill && !form.requiredSkills.includes(skill)) {
            setForm((prev) => ({ ...prev, requiredSkills: [...prev.requiredSkills, skill] }));
            setErrors((prev) => ({ ...prev, requiredSkills: '' }));
            setSkillInput('');
        }
    };

    const removeSkill = (skillToRemove) => {
        setForm((prev) => ({
            ...prev,
            requiredSkills: prev.requiredSkills.filter((skill) => skill !== skillToRemove),
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) {
            addToast('Please fix the validation errors before publishing', 'error');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                ...form,
                salaryMin: form.salaryMin ? parseInt(form.salaryMin, 10) : null,
                salaryMax: form.salaryMax ? parseInt(form.salaryMax, 10) : null,
            };

            const data = editingJobId
                ? await api.updateJob(editingJobId, payload)
                : await api.createJob(payload);

            if (data.success) {
                addToast(editingJobId ? 'Job updated successfully' : 'Job posted successfully', 'success');
                navigate('/recruiter/my-jobs');
            }
        } catch (err) {
            if (err.data?.errors) {
                setErrors(err.data.errors);
            }
            addToast(err.message || 'Failed to save job', 'error');
        } finally {
            setLoading(false);
        }
    };

    const previewLocationType = useMemo(() => (
        form.locationType === 'on-site' ? 'On-site' : form.locationType === 'hybrid' ? 'Hybrid' : 'Remote'
    ), [form.locationType]);

    if (bootLoading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading job details...</p>
            </div>
        );
    }

    return (
        <div className="page-post-job">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate('/recruiter')} style={{ marginBottom: 8 }}>
                        <ArrowLeft size={16} /> Back to Dashboard
                    </button>
                    <h1 className="page-title">{heading}</h1>
                    <p className="page-subtitle">All required fields must be complete before the posting can go live</p>
                </div>
            </motion.div>

            <motion.form className="post-job-form" onSubmit={handleSubmit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <div className="form-section">
                    <h3 className="form-section-title"><Briefcase size={18} /> Basic Information</h3>
                    <div className="form-grid">
                        <div className="form-field form-field-wide">
                            <label className="form-label">Job Title *</label>
                            <input className="input-field" value={form.title} onChange={(e) => handleChange('title', e.target.value)} />
                            {errors.title && <p className="form-error">{errors.title}</p>}
                        </div>
                        <div className="form-field">
                            <label className="form-label"><Building2 size={14} /> Company Name</label>
                            <input className="input-field" value={form.companyName} onChange={(e) => handleChange('companyName', e.target.value)} />
                        </div>
                        <div className="form-field">
                            <label className="form-label"><MapPin size={14} /> Location *</label>
                            <input className="input-field" value={form.location} onChange={(e) => handleChange('location', e.target.value)} />
                            {errors.location && <p className="form-error">{errors.location}</p>}
                        </div>
                    </div>
                </div>

                <div className="form-section">
                    <h3 className="form-section-title"><DollarSign size={18} /> Compensation & Type</h3>
                    <div className="form-grid">
                        <div className="form-field">
                            <label className="form-label">Min Salary</label>
                            <div className="salary-input-group">
                                <select className="input-field salary-currency" value={form.salaryCurrency} onChange={(e) => handleChange('salaryCurrency', e.target.value)}>
                                    <option value="USD">USD</option>
                                    <option value="EUR">EUR</option>
                                    <option value="GBP">GBP</option>
                                    <option value="EGP">EGP</option>
                                </select>
                                <input type="number" className="input-field" value={form.salaryMin} onChange={(e) => handleChange('salaryMin', e.target.value)} min="0" />
                            </div>
                        </div>
                        <div className="form-field">
                            <label className="form-label">Max Salary</label>
                            <input type="number" className="input-field" value={form.salaryMax} onChange={(e) => handleChange('salaryMax', e.target.value)} min="0" />
                        </div>
                        <div className="form-field">
                            <label className="form-label"><MapPin size={14} /> Location Type *</label>
                            <select className="input-field" value={form.locationType} onChange={(e) => handleChange('locationType', e.target.value)}>
                                <option value="on-site">On-site</option>
                                <option value="remote">Remote</option>
                                <option value="hybrid">Hybrid</option>
                            </select>
                        </div>
                        <div className="form-field">
                            <label className="form-label"><GraduationCap size={14} /> Experience Level *</label>
                            <select className="input-field" value={form.experienceLevel} onChange={(e) => handleChange('experienceLevel', e.target.value)}>
                                <option value="student">Student</option>
                                <option value="junior">Junior</option>
                                <option value="mid-level">Mid-Level</option>
                                <option value="senior">Senior</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="form-section">
                    <h3 className="form-section-title"><FileText size={18} /> Job Description</h3>
                    <div className="form-field">
                        <label className="form-label">Description *</label>
                        <textarea className="input-field post-job-textarea" value={form.description} onChange={(e) => handleChange('description', e.target.value)} rows={8} />
                        {errors.description && <p className="form-error">{errors.description}</p>}
                    </div>
                </div>

                <div className="form-section">
                    <h3 className="form-section-title"><Tag size={18} /> Requirements *</h3>
                    <p className="form-hint">Add at least one required skill or requirement.</p>
                    <div className="skills-input-container">
                        <div className="skills-input-row">
                            <input
                                type="text"
                                className="input-field skills-input"
                                placeholder="Add a requirement and press Enter"
                                value={skillInput}
                                onChange={(e) => setSkillInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ',') {
                                        e.preventDefault();
                                        addSkill();
                                    }
                                }}
                            />
                            <button type="button" className="btn btn-secondary" onClick={addSkill} disabled={!skillInput.trim()}>
                                <Plus size={16} /> Add
                            </button>
                        </div>
                        {errors.requiredSkills && <p className="form-error">{errors.requiredSkills}</p>}
                        {form.requiredSkills.length > 0 && (
                            <div className="skills-tags">
                                {form.requiredSkills.map((skill) => (
                                    <span key={skill} className="skill-tag">
                                        {skill}
                                        <button type="button" className="skill-tag-remove" onClick={() => removeSkill(skill)}>
                                            <X size={14} />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="form-section">
                    <h3 className="form-section-title">Candidate Filtering</h3>
                    <p className="form-hint">Choose how strict the ATS score filter should be for recruiter review labels.</p>
                    <div className="form-field">
                        <label className="form-label">ATS Strictness</label>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            {[
                                { id: 'lenient', label: 'Lenient', note: '40%+' },
                                { id: 'balanced', label: 'Balanced', note: '60%+' },
                                { id: 'strict', label: 'Strict', note: '80%+' },
                            ].map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    className={`btn ${form.atsStrictness === option.id ? 'btn-primary' : 'btn-secondary'}`}
                                    onClick={() => handleChange('atsStrictness', option.id)}
                                >
                                    {option.label} ({option.note})
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="form-section">
                    <h3 className="form-section-title">Job Card Preview</h3>
                    <div className="job-card-preview">
                        <div className="job-preview-header">
                            <h4 className="job-preview-title">{form.title || 'Job Title'}</h4>
                            {form.companyName && <span className="job-preview-company"><Building2 size={14} /> {form.companyName}</span>}
                        </div>
                        <div className="job-preview-tags">
                            <span className="badge badge-primary">{previewLocationType}</span>
                            <span className="badge badge-success">{form.experienceLevel}</span>
                            {(form.salaryMin || form.salaryMax) && (
                                <span className="badge badge-warning">
                                    {form.salaryCurrency} {form.salaryMin ? Number(form.salaryMin).toLocaleString() : '?'} - {form.salaryMax ? Number(form.salaryMax).toLocaleString() : '?'}
                                </span>
                            )}
                        </div>
                        {form.requiredSkills.length > 0 && (
                            <div className="job-preview-skills">
                                {form.requiredSkills.map((skill) => (
                                    <span key={skill} className="job-preview-skill">{skill}</span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="form-actions">
                    <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/recruiter/my-jobs')}>
                        Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                        {loading ? <><Loader size={18} className="spin" /> Saving...</> : <>{submitLabel} <ArrowRight size={18} /></>}
                    </button>
                </div>
            </motion.form>
        </div>
    );
}
