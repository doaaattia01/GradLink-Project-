import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Upload, FileText, X, CheckCircle, AlertCircle, Lightbulb, TrendingUp, Star, FilePlus2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import api from '../../services/api.js';
import ScoreRing from '../../components/ScoreRing.jsx';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import './DashboardPages.css';

export default function CVAnalysisPage() {
    const { state, dispatch, addToast } = useApp();
    const navigate = useNavigate();
    const [cvFile, setCvFile] = useState(null);
    const [fileText, setFileText] = useState(''); // Keep for sample CV

    const onDrop = useCallback(async (acceptedFiles) => {
        const file = acceptedFiles[0];
        if (!file) return;

        setCvFile(file);
        dispatch({ type: 'SET_CV_FILE', payload: { name: file.name, size: file.size, type: file.type } });
        addToast(`${file.name} ready for analysis`, 'success');
    }, [dispatch, addToast]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
        },
        maxFiles: 1,
        multiple: false,
    });

    const handleAnalyze = async () => {
        if (!cvFile && !fileText) {
            addToast('Please upload a CV file first', 'error');
            return;
        }

        if (!state.user.selectedCareerTrack) {
            addToast('Please select a career track in your profile first', 'warning');
            return;
        }

        dispatch({ type: 'SET_ANALYZING', payload: true });

        try {
            let result;
            if (cvFile) {
                // Real file upload to backend
                result = await api.uploadCV(cvFile);
            } else {
                // Text analysis (for sample CV)
                result = await api.analyzeText(fileText);
            }

            if (result.success) {
                dispatch({ type: 'SET_CV_ANALYSIS', payload: result.analysis });
                dispatch({ type: 'UPDATE_USER', payload: result.user });
                addToast('CV analysis complete! 🎉', 'success');
            } else {
                throw new Error(result.message || 'Analysis failed');
            }
        } catch (err) {
            console.error('Analysis error:', err);
            addToast(err.message || 'Analysis failed. Please try again.', 'error');
        } finally {
            dispatch({ type: 'SET_ANALYZING', payload: false });
        }
    };

    const handleSampleCV = () => {
        const sampleText = `John Doe
Frontend Developer

SUMMARY
Passionate frontend developer with experience in building responsive web applications using modern frameworks.

EXPERIENCE
Frontend Developer Intern - Tech Startup Co.
- Developed responsive web interfaces using React and JavaScript
- Implemented REST API integration for dynamic data fetching
- Collaborated with design team to implement UI components
- Improved page load time by optimizing component rendering

Junior Web Developer - Freelance
- Built 5+ client websites using HTML, CSS, and JavaScript
- Created responsive layouts for mobile and desktop
- Managed Git repositories and version control

PROJECTS
E-Commerce Platform
- Built a full-stack e-commerce application using React and Node.js
- Implemented user authentication and payment processing
- Designed responsive UI with modern CSS techniques

Portfolio Website
- Created a personal portfolio using React and CSS animations
- Integrated contact form with backend API
- Deployed on cloud hosting platform

Task Management App
- Developed a collaborative task management tool
- Used React for frontend with real-time updates
- Implemented drag-and-drop functionality

EDUCATION
Bachelor of Science in Computer Science - University of Technology, 2024

SKILLS
JavaScript, React, HTML, CSS, Git, Responsive Design, REST APIs, Node.js, SQL

CERTIFICATIONS
Meta Frontend Developer Certificate
Google UX Design Certificate`;

        setFileText(sampleText);
        dispatch({
            type: 'SET_CV_FILE',
            payload: { name: 'sample_cv.txt', size: sampleText.length, type: 'text/plain' }
        });
        addToast('Sample CV loaded! Click "Analyze" to proceed.', 'info');
    };

    const radarData = state.scores ? [
        { metric: 'Skills', value: state.scores.skillMatch },
        { metric: 'Experience', value: state.scores.experience },
        { metric: 'CV Quality', value: state.scores.cvQuality },
        { metric: 'Market', value: state.scores.marketCompetitiveness },
        { metric: 'Readiness', value: state.scores.careerReadiness },
    ] : [];

    return (
        <div className="page-cv-analysis">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">CV Analysis</h1>
                    <p className="page-subtitle">Upload your CV for AI-powered career readiness analysis</p>
                </div>
            </motion.div>

            {state.isAnalyzing ? (
                <div className="analyzing-state">
                    <div className="analyzing-spinner" />
                    <h3>Analyzing Your CV</h3>
                    <p>Our AI is evaluating your skills, experience, and career readiness...</p>
                </div>
            ) : !state.cvAnalysis ? (
                <>
                    {/* Upload Zone */}
                    <motion.div
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                    >
                        <div {...getRootProps()} className={`upload-zone ${isDragActive ? 'active' : ''}`}>
                            <input {...getInputProps()} />
                            <div className="upload-zone-icon">
                                <Upload size={28} />
                            </div>
                            <h3>Drop your CV here or click to upload</h3>
                            <p>Supports PDF and DOCX files</p>
                        </div>

                        {state.cvFile && (
                            <div className="file-preview">
                                <div className="file-preview-icon"><FileText size={20} /></div>
                                <div className="file-info">
                                    <div className="file-name">{state.cvFile.name}</div>
                                    <div className="file-size">{(state.cvFile.size / 1024).toFixed(1)} KB</div>
                                </div>
                                <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setCvFile(null);
                                        dispatch({ type: 'SET_CV_FILE', payload: null });
                                        setFileText('');
                                    }}
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        )}
                    </motion.div>

                    <div style={{ display: 'flex', gap: 12, marginTop: 24, justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button
                            className="btn btn-primary btn-lg"
                            onClick={handleAnalyze}
                            disabled={!cvFile && !fileText}
                        >
                            Analyze CV <TrendingUp size={18} />
                        </button>
                        <button className="btn btn-secondary btn-lg" onClick={handleSampleCV}>
                            Try Sample CV
                        </button>
                        <button
                            className="btn btn-secondary btn-lg"
                            onClick={() => navigate('/dashboard/cv-enhance')}
                            title="Skip the upload and build a CV from scratch"
                        >
                            <FilePlus2 size={18} /> Create CV
                        </button>
                    </div>
                </>
            ) : (
                /* Analysis Results */
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
                    {/* Score Overview */}
                    <div className="analysis-scores">
                        <div className="analysis-score-card">
                            <ScoreRing value={state.scores.careerReadiness} size={90} strokeWidth={7} color="#6366f1" />
                            <div className="analysis-score-label" style={{ marginTop: 8 }}>Career Readiness</div>
                        </div>
                        <div className="analysis-score-card">
                            <div className="analysis-score-value" style={{ color: '#10b981' }}>{state.scores.skillMatch}%</div>
                            <div className="analysis-score-label">Skill Match</div>
                        </div>
                        <div className="analysis-score-card">
                            <div className="analysis-score-value" style={{ color: '#f59e0b' }}>{state.scores.experience}%</div>
                            <div className="analysis-score-label">Experience</div>
                        </div>
                        <div className="analysis-score-card">
                            <div className="analysis-score-value" style={{ color: '#8b5cf6' }}>{state.scores.marketCompetitiveness}%</div>
                            <div className="analysis-score-label">Market Index</div>
                        </div>
                    </div>

                    {/* Radar Chart */}
                    <div className="analysis-section" style={{ marginBottom: 24 }}>
                        <h3 className="analysis-section-title"><Star size={18} /> Performance Radar</h3>
                        <div className="radar-container">
                            <ResponsiveContainer width="100%" height={300}>
                                <RadarChart data={radarData}>
                                    <PolarGrid stroke="var(--border-light)" />
                                    <PolarAngleAxis dataKey="metric" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                                    <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
                                    <Radar name="Score" dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                                </RadarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="analysis-grid">
                        {/* Summary */}
                        <div className="analysis-section">
                            <h3 className="analysis-section-title"><Lightbulb size={18} /> Summary</h3>
                            <p style={{ fontSize: '0.875rem', lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                                {state.cvAnalysis.summary}
                            </p>
                        </div>

                        {/* Skills Found */}
                        <div className="analysis-section">
                            <h3 className="analysis-section-title"><CheckCircle size={18} /> Skills Detected</h3>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {state.cvData.skills.map(skill => (
                                    <span key={skill} className="badge badge-primary">{skill}</span>
                                ))}
                            </div>
                        </div>

                        {/* Strengths */}
                        <div className="analysis-section">
                            <h3 className="analysis-section-title" style={{ color: 'var(--accent-500)' }}>
                                <CheckCircle size={18} /> Strengths
                            </h3>
                            <div className="analysis-list">
                                {state.cvAnalysis.strengths.map((s, i) => (
                                    <div key={i} className="analysis-list-item">
                                        <CheckCircle size={16} style={{ color: 'var(--accent-500)' }} />
                                        <span>{s}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Weaknesses */}
                        <div className="analysis-section">
                            <h3 className="analysis-section-title" style={{ color: 'var(--warning-500)' }}>
                                <AlertCircle size={18} /> Areas for Improvement
                            </h3>
                            <div className="analysis-list">
                                {state.cvAnalysis.weaknesses.map((w, i) => (
                                    <div key={i} className="analysis-list-item">
                                        <AlertCircle size={16} style={{ color: 'var(--warning-500)' }} />
                                        <span>{w}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Recommendations - full width */}
                        <div className="analysis-section" style={{ gridColumn: 'span 2' }}>
                            <h3 className="analysis-section-title"><Lightbulb size={18} /> Recommendations</h3>
                            <div className="analysis-list">
                                {state.cvAnalysis.recommendations.map((r, i) => (
                                    <div key={i} className="analysis-list-item">
                                        <Lightbulb size={16} style={{ color: 'var(--primary-500)' }} />
                                        <span>{r}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Re-analyze */}
                    <div style={{ textAlign: 'center', marginTop: 32 }}>
                        <button className="btn btn-secondary btn-lg" onClick={() => {
                            setCvFile(null);
                            setFileText('');
                            dispatch({ type: 'SET_CV_FILE', payload: null });
                            dispatch({
                                type: 'RESTORE_ANALYSIS', payload: {
                                    analysis: null,
                                    extractedData: null,
                                    scores: null,
                                    skillGaps: null,
                                    learningPaths: [],
                                    enhancedCV: null,
                                    _id: null,
                                }
                            });
                        }}>
                            Upload New CV
                        </button>
                    </div>
                </motion.div>
            )}
        </div>
    );
}
