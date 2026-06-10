import { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Search, Plus, Edit3, Trash2, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import './AdminPages.css';

const QUESTION_TYPES = ['coding', 'scenario', 'design', 'strategy', 'analysis', 'general'];
const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'];

export default function InterviewControlPage() {
    const { api, addToast } = useApp();
    const [activeTab, setActiveTab] = useState('questions');
    const [questions, setQuestions] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [config, setConfig] = useState({});
    const [showEditor, setShowEditor] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState(null);
    const [filters, setFilters] = useState({ type: '', difficulty: '', search: '', page: 1 });

    // Form state
    const [form, setForm] = useState({
        questionText: '', questionType: 'general', difficulty: 'medium',
        targetSkills: '', targetExperienceLevel: 'any',
        expectedTimeSeconds: 300, sampleAnswer: '',
        scoringRubric: { excellent: '', good: '', adequate: '', poor: '' },
    });

    useEffect(() => { loadData(); }, []);
    useEffect(() => { loadQuestions(); }, [filters]);

    const loadData = async () => {
        try {
            const [statsRes, configRes] = await Promise.all([
                api.request('/admin/interviews/stats'),
                api.request('/admin/interviews/config'),
            ]);
            if (statsRes.success) setStats(statsRes.stats);
            if (configRes.success) setConfig(configRes.config);
        } catch { }
    };

    const loadQuestions = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', String(filters.page));
            params.set('limit', '15');
            if (filters.type) params.set('type', filters.type);
            if (filters.difficulty) params.set('difficulty', filters.difficulty);
            if (filters.search) params.set('search', filters.search);

            const data = await api.request(`/admin/questions?${params.toString()}`);
            if (data.success) {
                setQuestions(data.questions);
                setPagination(data.pagination);
            }
        } catch { }
        setLoading(false);
    }, [filters]);

    const handleSaveQuestion = async () => {
        const body = {
            ...form,
            targetSkills: form.targetSkills.split(',').map(s => s.trim()).filter(Boolean),
        };

        try {
            if (editingQuestion) {
                await api.request(`/admin/questions/${editingQuestion._id}`, {
                    method: 'PUT', body: JSON.stringify(body),
                });
                addToast('Question updated', 'success');
            } else {
                await api.request('/admin/questions', {
                    method: 'POST', body: JSON.stringify(body),
                });
                addToast('Question created', 'success');
            }
            setShowEditor(false);
            setEditingQuestion(null);
            resetForm();
            loadQuestions();
        } catch (err) {
            addToast(err.message || 'Failed to save question', 'error');
        }
    };

    const handleEdit = (q) => {
        setEditingQuestion(q);
        setForm({
            questionText: q.questionText,
            questionType: q.questionType,
            difficulty: q.difficulty,
            targetSkills: (q.targetSkills || []).join(', '),
            targetExperienceLevel: q.targetExperienceLevel || 'any',
            expectedTimeSeconds: q.expectedTimeSeconds || 300,
            sampleAnswer: q.sampleAnswer || '',
            scoringRubric: q.scoringRubric || { excellent: '', good: '', adequate: '', poor: '' },
        });
        setShowEditor(true);
    };

    const handleDelete = async (q) => {
        if (!confirm('Delete this question?')) return;
        try {
            await api.request(`/admin/questions/${q._id}`, { method: 'DELETE' });
            addToast('Question deleted', 'success');
            loadQuestions();
        } catch (err) {
            addToast(err.message || 'Failed to delete', 'error');
        }
    };

    const resetForm = () => {
        setForm({
            questionText: '', questionType: 'general', difficulty: 'medium',
            targetSkills: '', targetExperienceLevel: 'any',
            expectedTimeSeconds: 300, sampleAnswer: '',
            scoringRubric: { excellent: '', good: '', adequate: '', poor: '' },
        });
    };

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Interview Control</h1>
                    <p className="admin-section-subtitle">Manage question banks and interview settings</p>
                </div>
            </div>

            {/* Stats */}
            {stats && (
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
                    <div className="stat-card">
                        <span className="stat-card-label">Total Interviews</span>
                        <span className="stat-card-value">{stats.total}</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-card-label">Average Score</span>
                        <span className="stat-card-value">{stats.averageScore}%</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-card-label">Completed</span>
                        <span className="stat-card-value">{stats.byStatus?.completed || 0}</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-card-label">In Progress</span>
                        <span className="stat-card-value">{stats.byStatus?.in_progress || 0}</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-card-label">Questions in Bank</span>
                        <span className="stat-card-value">{pagination.total}</span>
                    </div>
                </div>
            )}

            {/* Difficulty Chart */}
            {stats?.byDifficulty?.length > 0 && (
                <div className="chart-panel" style={{ marginBottom: 20 }}>
                    <h3 className="chart-panel-title" style={{ marginBottom: 12 }}>Score by Difficulty</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={stats.byDifficulty}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                            <XAxis dataKey="difficulty" tick={{ fontSize: 12, fill: 'var(--text-tertiary)' }} />
                            <YAxis tick={{ fontSize: 12, fill: 'var(--text-tertiary)' }} />
                            <Tooltip contentStyle={{ background: 'var(--surface-1)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12 }} />
                            <Bar dataKey="avgScore" fill="#6366f1" radius={[4, 4, 0, 0]} name="Avg Score" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}

            {/* Question Bank */}
            <div className="admin-table-container">
                <div className="admin-table-header">
                    <span className="admin-table-title">Question Bank</span>
                    <div className="admin-table-actions">
                        <div className="admin-search">
                            <Search size={16} />
                            <input type="text" placeholder="Search questions..." onChange={(e) => {
                                clearTimeout(window._qSearchTO);
                                window._qSearchTO = setTimeout(() => setFilters(f => ({ ...f, search: e.target.value, page: 1 })), 300);
                            }} />
                        </div>
                        <select className="admin-select" value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value, page: 1 }))}>
                            <option value="">All Types</option>
                            {QUESTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select className="admin-select" value={filters.difficulty} onChange={e => setFilters(f => ({ ...f, difficulty: e.target.value, page: 1 }))}>
                            <option value="">All Difficulty</option>
                            {DIFFICULTY_LEVELS.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <button className="admin-btn primary" onClick={() => { resetForm(); setEditingQuestion(null); setShowEditor(true); }}>
                            <Plus size={14} /> Add Question
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="admin-loading"><div className="admin-spinner" /></div>
                ) : questions.length === 0 ? (
                    <div className="admin-empty"><Search size={40} /><span className="admin-empty-text">No questions found</span></div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th style={{ width: '40%' }}>Question</th>
                                        <th>Type</th>
                                        <th>Difficulty</th>
                                        <th>Skills</th>
                                        <th>Used</th>
                                        <th>Avg Score</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {questions.map(q => (
                                        <tr key={q._id}>
                                            <td style={{ maxWidth: 400 }}>
                                                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {q.questionText}
                                                </div>
                                            </td>
                                            <td><span className="status-badge active">{q.questionType}</span></td>
                                            <td><span className={`status-badge ${q.difficulty === 'hard' ? 'banned' : q.difficulty === 'medium' ? 'pending' : 'active'}`}>{q.difficulty}</span></td>
                                            <td>{(q.targetSkills || []).slice(0, 2).join(', ') || '-'}</td>
                                            <td>{q.analytics?.timesUsed || 0}</td>
                                            <td>{q.analytics?.averageScore ? `${Math.round(q.analytics.averageScore)}%` : '-'}</td>
                                            <td>
                                                <div style={{ display: 'flex', gap: 4 }}>
                                                    <button className="admin-btn small" onClick={() => handleEdit(q)}><Edit3 size={14} /></button>
                                                    <button className="admin-btn small danger" onClick={() => handleDelete(q)}><Trash2 size={14} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="admin-pagination">
                            <span className="pagination-info">Page {pagination.page} of {pagination.pages}</span>
                            <div className="pagination-buttons">
                                <button className="pagination-btn" disabled={pagination.page <= 1} onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}><ChevronLeft size={14} /></button>
                                <button className="pagination-btn" disabled={pagination.page >= pagination.pages} onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}><ChevronRight size={14} /></button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Question Editor Modal */}
            {showEditor && (
                <div className="admin-modal-overlay" onClick={() => setShowEditor(false)}>
                    <div className="admin-modal" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <h3 className="admin-modal-title">{editingQuestion ? 'Edit Question' : 'New Question'}</h3>
                            <button className="admin-btn icon-only" onClick={() => setShowEditor(false)}><X size={16} /></button>
                        </div>
                        <div className="admin-modal-body">
                            <div className="admin-form-group">
                                <label className="admin-form-label">Question Text *</label>
                                <textarea className="admin-form-textarea" rows={4} value={form.questionText}
                                    onChange={e => setForm(f => ({ ...f, questionText: e.target.value }))}
                                    placeholder="Enter the interview question..." />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Type</label>
                                    <select className="admin-select" style={{ width: '100%' }} value={form.questionType}
                                        onChange={e => setForm(f => ({ ...f, questionType: e.target.value }))}>
                                        {QUESTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Difficulty</label>
                                    <select className="admin-select" style={{ width: '100%' }} value={form.difficulty}
                                        onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}>
                                        {DIFFICULTY_LEVELS.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Target Skills (comma separated)</label>
                                <input className="admin-form-input" value={form.targetSkills}
                                    onChange={e => setForm(f => ({ ...f, targetSkills: e.target.value }))}
                                    placeholder="React, JavaScript, TypeScript" />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Experience Level</label>
                                    <select className="admin-select" style={{ width: '100%' }} value={form.targetExperienceLevel}
                                        onChange={e => setForm(f => ({ ...f, targetExperienceLevel: e.target.value }))}>
                                        <option value="any">Any</option>
                                        <option value="student">Student</option>
                                        <option value="junior">Junior</option>
                                        <option value="mid-level">Mid-Level</option>
                                        <option value="senior">Senior</option>
                                    </select>
                                </div>
                                <div className="admin-form-group">
                                    <label className="admin-form-label">Expected Time (seconds)</label>
                                    <input type="number" className="admin-form-input" value={form.expectedTimeSeconds}
                                        onChange={e => setForm(f => ({ ...f, expectedTimeSeconds: parseInt(e.target.value) }))} />
                                </div>
                            </div>
                            <div className="admin-form-group">
                                <label className="admin-form-label">Sample Answer</label>
                                <textarea className="admin-form-textarea" rows={3} value={form.sampleAnswer}
                                    onChange={e => setForm(f => ({ ...f, sampleAnswer: e.target.value }))}
                                    placeholder="Expected answer or key points..." />
                            </div>
                        </div>
                        <div className="admin-modal-footer">
                            <button className="admin-btn" onClick={() => setShowEditor(false)}>Cancel</button>
                            <button className="admin-btn primary" onClick={handleSaveQuestion} disabled={!form.questionText.trim()}>
                                {editingQuestion ? 'Update' : 'Create'} Question
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
