import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
    BookOpen, Clock, TrendingUp, CheckCircle, Award, FileText, Search,
    Loader, RefreshCcw, Link as LinkIcon, AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

// Build the Google search URL we open when the user clicks "Search this course".
// We never store URLs from the AI — only this redirect lets the user find the
// real, current link themselves.
function googleSearchUrl(title, platform) {
    return `https://www.google.com/search?q=${encodeURIComponent(`${title} ${platform}`)}`;
}

const PRIORITY_LABEL = {
    critical: { label: 'Critical', tone: 'high' },
    improvement: { label: 'Improvement', tone: 'medium' },
    competitive: { label: 'Edge', tone: 'low' },
    manual: { label: 'Custom', tone: 'low' },
};

export default function LearningPathsPage() {
    const { addToast, dispatch } = useApp();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [items, setItems] = useState([]);
    const [totalReadiness, setTotalReadiness] = useState(0);

    // Per-skill UI state — tracks which skill is currently fetching suggestions,
    // showing them, fetching a checklist, etc. Keyed by skill name (lowercased).
    const [busy, setBusy] = useState({}); // { [skillKey]: 'suggesting' | 'selecting' | 'regenerating' }
    const [openSuggest, setOpenSuggest] = useState({}); // skillKey → boolean
    const [pasteForms, setPasteForms] = useState({});   // skillKey → { title, platform, url }

    const setSkillBusy = (skillKey, value) => setBusy((prev) => ({ ...prev, [skillKey]: value }));

    const loadPaths = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const data = await (await import('../../services/api.js')).default.getLearningPaths();
            if (data.success) {
                setItems(data.items || []);
                setTotalReadiness(data.totalReadiness || 0);
            } else {
                setLoadError(data.message || 'Failed to load learning paths');
            }
        } catch (err) {
            setLoadError(err.message || 'Failed to load learning paths');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadPaths(); }, [loadPaths]);

    // -- Replace one item by skill (used after every save) -----------------
    const replaceItemPath = (skill, newPath) => {
        setItems((prev) => prev.map((it) => (
            it.skill.toLowerCase() === skill.toLowerCase()
                ? { ...it, path: newPath }
                : it
        )));
        // Recompute aggregate readiness so the header stays in sync.
        setItems((prev) => {
            const active = prev.filter((it) => it.path?.selectedCourse);
            const avg = active.length
                ? Math.round(active.reduce((s, it) => s + (it.path?.readinessPercent || 0), 0) / active.length)
                : 0;
            setTotalReadiness(avg);
            return prev;
        });
    };

    // ---- Action: ask Ollama for course suggestions ------------------------
    const handleSuggest = async (item) => {
        const key = item.skill.toLowerCase();
        setSkillBusy(key, 'suggesting');
        setOpenSuggest((p) => ({ ...p, [key]: true }));
        try {
            const api = (await import('../../services/api.js')).default;
            const data = await api.suggestCourses(item.skill);
            if (data.success) {
                // Server cached suggestions onto the path — keep it in sync locally.
                replaceItemPath(item.skill, {
                    ...(item.path || {}),
                    skill: item.skill,
                    category: item.category,
                    impact: item.impact,
                    suggestions: data.suggestions,
                });
            }
        } catch (err) {
            addToast(err.message || 'Could not fetch suggestions', 'error');
        } finally {
            setSkillBusy(key, null);
        }
    };

    // ---- Action: select a course (or paste your own) ----------------------
    const handleSelect = async (item, course, { regenerate = false } = {}) => {
        const key = item.skill.toLowerCase();
        // If the user is changing an existing course, warn — progress will reset.
        const existing = item.path?.selectedCourse;
        const isSwitch = existing && (existing.title !== course.title || existing.platform !== course.platform);
        if (isSwitch && !window.confirm('Switching courses will reset your checklist progress. Continue?')) {
            return;
        }

        setSkillBusy(key, 'selecting');
        try {
            const api = (await import('../../services/api.js')).default;
            const data = await api.selectLearningCourse({
                skill: item.skill,
                course,
                category: item.category,
                impact: item.impact,
                regenerate,
            });
            if (data.success) {
                replaceItemPath(item.skill, data.path);
                addToast('Course saved. Checklist generated.', 'success');
                setOpenSuggest((p) => ({ ...p, [key]: false }));
            } else if (data.ollama && data.path) {
                // Course saved but checklist failed — surface a retry affordance.
                replaceItemPath(item.skill, data.path);
                addToast(data.message || 'Course saved, but checklist failed. Retry below.', 'error');
            } else {
                addToast(data.message || 'Failed to save course', 'error');
            }
        } catch (err) {
            addToast(err.message || 'Failed to save course', 'error');
        } finally {
            setSkillBusy(key, null);
        }
    };

    // ---- Action: regenerate checklist when it was empty / user wants new ---
    const handleRegenerate = async (item) => {
        const key = item.skill.toLowerCase();
        setSkillBusy(key, 'regenerating');
        try {
            const api = (await import('../../services/api.js')).default;
            const data = await api.regenerateChecklist(item.skill);
            if (data.success) {
                replaceItemPath(item.skill, data.path);
                addToast('Checklist regenerated', 'success');
            } else {
                addToast(data.message || 'Failed to regenerate', 'error');
            }
        } catch (err) {
            addToast(err.message || 'Failed to regenerate', 'error');
        } finally {
            setSkillBusy(key, null);
        }
    };

    // ---- Action: toggle a checklist topic ---------------------------------
    const handleToggle = async (item, topic) => {
        const path = item.path;
        if (!path?._id) return;
        const next = !topic.completed;
        // Optimistic update — server is authoritative on readinessPercent.
        const optimistic = {
            ...path,
            checklist: path.checklist.map((t) => (t.id === topic.id ? { ...t, completed: next } : t)),
        };
        replaceItemPath(item.skill, optimistic);

        try {
            const api = (await import('../../services/api.js')).default;
            const data = await api.toggleChecklistTopic(path._id, topic.id, next);
            if (data.success) {
                replaceItemPath(item.skill, data.path);
                // Push the updated XP / level / badges into global state so the
                // sidebar, dashboard, and Growth Tracking page reflect it live.
                if (data.user) dispatch({ type: 'UPDATE_USER', payload: data.user });
                if (data.justCompleted) {
                    addToast(`Course complete! +${data.xpAwarded || 40} XP`, 'success');
                }
            } else {
                replaceItemPath(item.skill, path); // rollback
                addToast(data.message || 'Failed to update topic', 'error');
            }
        } catch (err) {
            replaceItemPath(item.skill, path); // rollback
            addToast(err.message || 'Failed to update topic', 'error');
        }
    };

    // -------------------------------------------------------------------- UI
    if (loading) {
        return (
            <div className="page-learning">
                <div className="page-header">
                    <h1 className="page-title">Learning Paths</h1>
                    <p className="page-subtitle">Loading your skill-gap roadmap…</p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
                    <Loader size={32} className="spin" />
                </div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="page-learning">
                <div className="page-header">
                    <h1 className="page-title">Learning Paths</h1>
                </div>
                <div className="empty-state">
                    <AlertTriangle size={48} />
                    <h3>Couldn't load your learning paths</h3>
                    <p>{loadError}</p>
                    <button className="btn btn-secondary" onClick={loadPaths}>Try again</button>
                </div>
            </div>
        );
    }

    if (!items.length) {
        return (
            <div className="page-learning">
                <div className="page-header">
                    <h1 className="page-title">Learning Paths</h1>
                    <p className="page-subtitle">Your skill-gap-driven study roadmap</p>
                </div>
                <div className="empty-state">
                    <FileText size={48} />
                    <h3>No Skill Gaps Yet</h3>
                    <p>Analyze your CV first so we can identify the skills you should focus on.</p>
                    <a href="/dashboard/cv-analysis" className="btn btn-primary btn-lg">Go to CV Analysis</a>
                </div>
            </div>
        );
    }

    return (
        <div className="page-learning">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Learning Paths</h1>
                    <p className="page-subtitle">
                        {items.length} skill{items.length === 1 ? '' : 's'} to focus on  ·  Average readiness {totalReadiness}%
                    </p>
                </div>
            </motion.div>

            <div className="learning-paths-list">
                {items.map((item, idx) => {
                    const key = item.skill.toLowerCase();
                    const path = item.path;
                    const isBusy = busy[key];
                    const priority = PRIORITY_LABEL[item.category] || PRIORITY_LABEL.manual;
                    const suggestions = path?.suggestions || [];
                    const selected = path?.selectedCourse;
                    const checklist = path?.checklist || [];
                    const readiness = path?.readinessPercent || 0;
                    const showSuggestions = openSuggest[key] || (!selected && suggestions.length > 0);
                    const paste = pasteForms[key] || { title: '', platform: '', url: '' };

                    return (
                        <motion.div
                            key={item.skill}
                            className="learning-path-card"
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                        >
                            <div className="learning-path-header">
                                <div className="learning-path-info">
                                    <div className="learning-path-priority">
                                        <span className={`priority-badge priority-${priority.tone}`}>
                                            {priority.label}
                                        </span>
                                    </div>
                                    <h3>{item.skill}</h3>
                                    <div className="learning-path-meta">
                                        {item.impact > 0 && (
                                            <span><TrendingUp size={14} /> +{item.impact}% readiness</span>
                                        )}
                                        {selected && (
                                            <span><BookOpen size={14} /> {selected.platform}</span>
                                        )}
                                        {selected && (
                                            <span><CheckCircle size={14} /> {readiness}% complete</span>
                                        )}
                                    </div>
                                    {item.description && !selected && (
                                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)', margin: '6px 0 0' }}>
                                            {item.description}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* ---- No course yet OR user opened suggestions ---- */}
                            {!selected && (
                                <div style={{ padding: '12px 16px 0' }}>
                                    {!suggestions.length && !isBusy && (
                                        <button
                                            className="btn btn-primary btn-sm"
                                            onClick={() => handleSuggest(item)}
                                        >
                                            <Search size={14} /> Get course suggestions
                                        </button>
                                    )}
                                    {isBusy === 'suggesting' && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-tertiary)' }}>
                                            <Loader size={14} className="spin" /> Asking GradLink for the best 5 courses…
                                        </div>
                                    )}
                                </div>
                            )}

                            {showSuggestions && suggestions.length > 0 && (
                                <div className="learning-path-courses">
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', padding: '0 16px 8px' }}>
                                        Pick a course or paste your own. We don't store AI-generated links — the search button takes you to Google so you find the real one.
                                    </div>
                                    {suggestions.map((s, sIdx) => (
                                        <div key={`${s.title}-${sIdx}`} className="course-card">
                                            <div className="course-card-info">
                                                <div className="course-card-provider">{s.platform}</div>
                                                <h4 className="course-card-title">{s.title}</h4>
                                            </div>
                                            <div className="course-card-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                                <a
                                                    className="btn btn-secondary btn-sm"
                                                    href={googleSearchUrl(s.title, s.platform)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    <Search size={14} /> Search this course
                                                </a>
                                                <button
                                                    className="btn btn-primary btn-sm"
                                                    onClick={() => handleSelect(item, s)}
                                                    disabled={isBusy === 'selecting'}
                                                >
                                                    {isBusy === 'selecting' ? <Loader size={14} className="spin" /> : <CheckCircle size={14} />}
                                                    Use this course
                                                </button>
                                            </div>
                                        </div>
                                    ))}

                                    {/* Paste-your-own form */}
                                    <details style={{ padding: '12px 16px' }}>
                                        <summary style={{ cursor: 'pointer', color: 'var(--primary-500)', fontWeight: 600 }}>
                                            <LinkIcon size={14} style={{ verticalAlign: 'middle' }} /> Already found a course? Paste it here
                                        </summary>
                                        <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                                            <input
                                                className="input"
                                                placeholder="Course title"
                                                value={paste.title}
                                                onChange={(e) => setPasteForms({ ...pasteForms, [key]: { ...paste, title: e.target.value } })}
                                            />
                                            <input
                                                className="input"
                                                placeholder="Platform (e.g. Udemy, Coursera, YouTube)"
                                                value={paste.platform}
                                                onChange={(e) => setPasteForms({ ...pasteForms, [key]: { ...paste, platform: e.target.value } })}
                                            />
                                            <input
                                                className="input"
                                                placeholder="URL (optional)"
                                                value={paste.url}
                                                onChange={(e) => setPasteForms({ ...pasteForms, [key]: { ...paste, url: e.target.value } })}
                                            />
                                            <button
                                                className="btn btn-primary btn-sm"
                                                disabled={!paste.title.trim() || !paste.platform.trim() || isBusy === 'selecting'}
                                                onClick={() => handleSelect(item, {
                                                    title: paste.title.trim(),
                                                    platform: paste.platform.trim(),
                                                    url: paste.url.trim(),
                                                })}
                                            >
                                                Save my course
                                            </button>
                                        </div>
                                    </details>
                                </div>
                            )}

                            {/* ---- Selected course + checklist ---- */}
                            {selected && (
                                <div style={{ padding: '12px 16px 18px' }}>
                                    <div className="course-card" style={{ marginBottom: 12 }}>
                                        <div className="course-card-info">
                                            <div className="course-card-provider">{selected.platform}</div>
                                            <h4 className="course-card-title">{selected.title}</h4>
                                            <div className="course-card-meta">
                                                {selected.url ? (
                                                    <a href={selected.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-500)' }}>
                                                        Open my saved link
                                                    </a>
                                                ) : (
                                                    <a href={googleSearchUrl(selected.title, selected.platform)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-500)' }}>
                                                        <Search size={12} /> Find on Google
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                        <div className="course-card-actions">
                                            <button
                                                className="btn btn-secondary btn-sm"
                                                onClick={() => setOpenSuggest((p) => ({ ...p, [key]: true }))}
                                            >
                                                <RefreshCcw size={14} /> Change course
                                            </button>
                                        </div>
                                    </div>

                                    {/* Green progress bar — fills as topics are checked. Inline styles
                                        override the default purple `job-detail-match-fill` so it reads
                                        clearly as "you're making progress". */}
                                    <div
                                        style={{
                                            position: 'relative',
                                            height: 10,
                                            background: 'var(--surface-3, #e2e8f0)',
                                            borderRadius: 999,
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: `${readiness}%`,
                                                height: '100%',
                                                background: readiness === 100
                                                    ? 'linear-gradient(90deg, #059669, #10b981)'
                                                    : 'linear-gradient(90deg, #10b981, #34d399)',
                                                transition: 'width 280ms ease-out, background 280ms ease',
                                                boxShadow: readiness > 0 ? '0 0 0 1px rgba(16, 185, 129, 0.2) inset' : 'none',
                                            }}
                                        />
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', margin: '6px 0 12px', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                        <span>{checklist.filter((t) => t.completed).length}/{checklist.length} topics completed</span>
                                        <span style={{ color: readiness === 100 ? '#10b981' : 'var(--text-tertiary)', fontWeight: readiness === 100 ? 700 : 400 }}>{readiness}%</span>
                                    </div>

                                    {/* Once the course is complete (first time readiness hit 100), hide
                                        the checklist entirely and show a celebratory completed-state.
                                        We use the persisted completedAt rather than just live readiness
                                        so un-checking a topic later doesn't put the checklist back. */}
                                    {path?.completedAt ? (
                                        <div
                                            style={{
                                                marginTop: 4,
                                                padding: '16px 18px',
                                                borderRadius: 12,
                                                border: '1px solid rgba(16, 185, 129, 0.35)',
                                                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08), rgba(59, 130, 246, 0.05))',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 14,
                                            }}
                                        >
                                            <div style={{
                                                width: 44, height: 44, borderRadius: '50%',
                                                background: 'rgba(16, 185, 129, 0.15)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                color: '#10b981', flexShrink: 0,
                                            }}>
                                                <Award size={22} />
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 700, color: '#059669', fontSize: 'var(--text-sm)' }}>
                                                    Course complete
                                                </div>
                                                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                                    Counted toward your Growth Tracking on {new Date(path.completedAt).toLocaleDateString()}.
                                                </div>
                                            </div>
                                        </div>
                                    ) : checklist.length > 0 ? (
                                        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
                                            {checklist.map((topic) => (
                                                <li key={topic.id}>
                                                    <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer', padding: '8px 10px', border: '1px solid var(--border-light)', borderRadius: 8, background: topic.completed ? 'rgba(16, 185, 129, 0.06)' : 'transparent' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={topic.completed}
                                                            onChange={() => handleToggle(item, topic)}
                                                            style={{ accentColor: '#10b981' }}
                                                        />
                                                        <span style={{ textDecoration: topic.completed ? 'line-through' : 'none', color: topic.completed ? 'var(--text-tertiary)' : 'inherit' }}>
                                                            {topic.text}
                                                        </span>
                                                    </label>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, border: '1px dashed var(--border-light)', borderRadius: 8 }}>
                                            <AlertTriangle size={16} />
                                            <span style={{ flex: 1, fontSize: 'var(--text-sm)' }}>
                                                The AI couldn't build a checklist for this course. Try again — it's usually a slow / busy Ollama.
                                            </span>
                                            <button
                                                className="btn btn-secondary btn-sm"
                                                onClick={() => handleRegenerate(item)}
                                                disabled={isBusy === 'regenerating'}
                                            >
                                                {isBusy === 'regenerating' ? <Loader size={14} className="spin" /> : <RefreshCcw size={14} />}
                                                Retry
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
}
