import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Briefcase, MapPin, Building2, TrendingUp, Search,
    Filter, ArrowRight, Clock, DollarSign, Loader, X
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

const fadeUp = {
    hidden: { opacity: 0, y: 15 },
    visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.4 } })
};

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

export default function JobBoardPage() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [locationType, setLocationType] = useState('');
    const [experienceLevel, setExperienceLevel] = useState('');
    const [total, setTotal] = useState(0);

    useEffect(() => {
        fetchJobs();
    }, [locationType, experienceLevel]);

    const fetchJobs = async (searchQuery) => {
        setLoading(true);
        try {
            const params = {};
            if (searchQuery || search) params.search = searchQuery ?? search;
            if (locationType) params.locationType = locationType;
            if (experienceLevel) params.experienceLevel = experienceLevel;

            const data = await api.browseJobs(params);
            if (data.success) {
                setJobs(data.jobs);
                setTotal(data.total);
            }
        } catch (err) {
            addToast('Failed to load jobs', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        fetchJobs(search);
    };

    const clearFilters = () => {
        setSearch('');
        setLocationType('');
        setExperienceLevel('');
        fetchJobs('');
    };

    const hasFilters = search || locationType || experienceLevel;

    return (
        <div className="page-job-board">
            <motion.div className="page-header" initial="hidden" animate="visible" variants={fadeUp}>
                <div>
                    <h1 className="page-title">
                        Job <span className="text-gradient">Board</span> 💼
                    </h1>
                    <p className="page-subtitle">
                        Browse {total} open position{total !== 1 ? 's' : ''} from top companies
                    </p>
                </div>
            </motion.div>

            {/* Search & Filters */}
            <motion.div
                className="job-board-filters"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <form className="job-search-form" onSubmit={handleSearch}>
                    <div className="job-search-input-wrap">
                        <Search size={18} className="job-search-icon" />
                        <input
                            type="text"
                            className="input-field job-search-input"
                            placeholder="Search by title, skill, or keyword..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        {search && (
                            <button type="button" className="job-search-clear" onClick={() => { setSearch(''); fetchJobs(''); }}>
                                <X size={16} />
                            </button>
                        )}
                    </div>
                    <button type="submit" className="btn btn-primary">
                        <Search size={16} /> Search
                    </button>
                </form>

                <div className="job-filter-row">
                    <div className="job-filter-group">
                        <Filter size={14} />
                        <select
                            className="input-field job-filter-select"
                            value={locationType}
                            onChange={(e) => setLocationType(e.target.value)}
                        >
                            <option value="">All Locations</option>
                            <option value="on-site">On-site</option>
                            <option value="remote">Remote</option>
                            <option value="hybrid">Hybrid</option>
                        </select>
                    </div>

                    <div className="job-filter-group">
                        <TrendingUp size={14} />
                        <select
                            className="input-field job-filter-select"
                            value={experienceLevel}
                            onChange={(e) => setExperienceLevel(e.target.value)}
                        >
                            <option value="">All Levels</option>
                            <option value="student">Student</option>
                            <option value="junior">Junior</option>
                            <option value="mid-level">Mid-Level</option>
                            <option value="senior">Senior</option>
                        </select>
                    </div>

                    {hasFilters && (
                        <button className="btn btn-ghost btn-sm" onClick={clearFilters}>
                            <X size={14} /> Clear Filters
                        </button>
                    )}
                </div>
            </motion.div>

            {/* Job Listings */}
            {loading ? (
                <div className="analyzing-state">
                    <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                    <p>Loading jobs...</p>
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
                    <h3>No Jobs Found</h3>
                    <p>
                        {hasFilters
                            ? 'Try adjusting your search or filters to find more opportunities.'
                            : 'There are no job listings yet. Check back soon!'}
                    </p>
                    {hasFilters && (
                        <button className="btn btn-primary" onClick={clearFilters}>
                            Clear Filters
                        </button>
                    )}
                </motion.div>
            ) : (
                <motion.div
                    className="job-board-grid"
                    initial="hidden"
                    animate="visible"
                    variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
                >
                    {jobs.map((job) => {
                        const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);

                        return (
                            <motion.div
                                key={job._id}
                                className="job-listing-card"
                                variants={fadeUp}
                                onClick={() => navigate(`/dashboard/jobs/${job._id}`)}
                            >
                                <div className="job-listing-header">
                                    <div className="job-listing-company-icon">
                                        <Building2 size={22} />
                                    </div>
                                    <div className="job-listing-title-area">
                                        <h3 className="job-listing-title">{job.title}</h3>
                                        {job.companyName && (
                                            <span className="job-listing-company">{job.companyName}</span>
                                        )}
                                    </div>
                                    <span className="job-listing-time">
                                        <Clock size={12} /> {timeAgo(job.createdAt)}
                                    </span>
                                </div>

                                <div className="job-listing-badges">
                                    <span className="badge badge-primary">
                                        <MapPin size={11} /> {locationTypeLabel(job.locationType)}
                                    </span>
                                    <span className="badge badge-success">
                                        <TrendingUp size={11} /> {experienceLevelLabel(job.experienceLevel)}
                                    </span>
                                    {salary && (
                                        <span className="badge badge-warning">
                                            <DollarSign size={11} /> {salary}
                                        </span>
                                    )}
                                </div>

                                {job.requiredSkills?.length > 0 && (
                                    <div className="job-listing-skills">
                                        {job.requiredSkills.slice(0, 6).map(skill => (
                                            <span key={skill} className="job-listing-skill">{skill}</span>
                                        ))}
                                        {job.requiredSkills.length > 6 && (
                                            <span className="job-listing-skill extra">+{job.requiredSkills.length - 6}</span>
                                        )}
                                    </div>
                                )}

                                <div className="job-listing-footer">
                                    <span className="job-listing-cta">
                                        View Details <ArrowRight size={14} />
                                    </span>
                                </div>
                            </motion.div>
                        );
                    })}
                </motion.div>
            )}
        </div>
    );
}
