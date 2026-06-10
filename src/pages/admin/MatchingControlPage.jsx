import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Save, RotateCcw } from 'lucide-react';
import './AdminPages.css';

const DEFAULT_WEIGHTS = {
    skill_weight: 0.40,
    experience_weight: 0.25,
    education_weight: 0.15,
    career_alignment_weight: 0.10,
    interview_weight: 0.10,
};

const WEIGHT_LABELS = {
    skill_weight: 'Skill Match',
    experience_weight: 'Experience',
    education_weight: 'Education',
    career_alignment_weight: 'Career Alignment',
    interview_weight: 'Interview Score',
};

export default function MatchingControlPage() {
    const { api, addToast } = useApp();
    const [config, setConfig] = useState({ ...DEFAULT_WEIGHTS, min_score_threshold: 60, fuzzy_matching: true });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadConfig();
    }, []);

    const loadConfig = async () => {
        try {
            const data = await api.request('/admin/matching/config');
            if (data.success) setConfig({ ...DEFAULT_WEIGHTS, ...data.config });
        } catch (err) {
            addToast('Failed to load matching config', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleWeightChange = (key, value) => {
        setConfig(prev => ({ ...prev, [key]: parseFloat(value) }));
    };

    const totalWeight = Object.keys(DEFAULT_WEIGHTS).reduce((sum, k) => sum + (config[k] || 0), 0);
    const isValid = Math.abs(totalWeight - 1.0) < 0.01;

    const handleSave = async () => {
        if (!isValid) {
            addToast('Weights must sum to 1.0', 'error');
            return;
        }
        setSaving(true);
        try {
            await api.request('/admin/matching/config', {
                method: 'PUT',
                body: JSON.stringify(config),
            });
            addToast('Matching configuration saved', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to save config', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleReset = () => {
        setConfig({ ...DEFAULT_WEIGHTS, min_score_threshold: 60, fuzzy_matching: true });
    };

    if (loading) return <div className="admin-loading"><div className="admin-spinner" /></div>;

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">Matching Control</h1>
                    <p className="admin-section-subtitle">Adjust job matching algorithm weights and thresholds</p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="admin-btn" onClick={handleReset}><RotateCcw size={14} /> Reset Defaults</button>
                    <button className="admin-btn primary" onClick={handleSave} disabled={saving || !isValid}>
                        <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                {/* Weights */}
                <div className="chart-panel">
                    <h3 className="chart-panel-title" style={{ marginBottom: 20 }}>Algorithm Weights</h3>
                    {Object.entries(WEIGHT_LABELS).map(([key, label]) => (
                        <div className="weight-slider" key={key}>
                            <div className="weight-slider-header">
                                <span className="weight-slider-label">{label}</span>
                                <span className="weight-slider-value">{(config[key] * 100).toFixed(0)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.05"
                                value={config[key]}
                                onChange={(e) => handleWeightChange(key, e.target.value)}
                            />
                        </div>
                    ))}
                    <div className={`weight-total ${isValid ? 'valid' : 'invalid'}`}>
                        <span>Total Weight</span>
                        <span>{(totalWeight * 100).toFixed(0)}% {isValid ? '✓' : '(must be 100%)'}</span>
                    </div>
                </div>

                {/* Thresholds */}
                <div className="chart-panel">
                    <h3 className="chart-panel-title" style={{ marginBottom: 20 }}>Thresholds & Options</h3>
                    <div className="admin-form-group">
                        <label className="admin-form-label">Minimum Match Score</label>
                        <input
                            type="number"
                            className="admin-form-input"
                            min="0"
                            max="100"
                            value={config.min_score_threshold}
                            onChange={(e) => setConfig(prev => ({ ...prev, min_score_threshold: parseInt(e.target.value) }))}
                        />
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 4 }}>
                            Candidates below this threshold won't appear in match results
                        </p>
                    </div>
                    <div className="admin-form-group">
                        <label className="admin-form-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={config.fuzzy_matching}
                                onChange={(e) => setConfig(prev => ({ ...prev, fuzzy_matching: e.target.checked }))}
                                style={{ width: 18, height: 18, accentColor: 'var(--primary-500)' }}
                            />
                            Enable Fuzzy Skill Matching
                        </label>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 4 }}>
                            Matches similar skills (e.g., "React" → "React.js", "ReactJS")
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
