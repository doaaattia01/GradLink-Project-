import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Brain, ArrowLeft, ArrowRight, Loader, CheckCircle, XCircle,
    Clock, Target, Zap, Shield, Send, Award, RotateCcw,
    MessageSquare, Code, Palette, BarChart3, Lightbulb,
    ChevronRight, Star, Trophy, AlertTriangle, Lock
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './InterviewPage.css';

const typeIcons = {
    coding: Code,
    scenario: MessageSquare,
    design: Palette,
    strategy: Lightbulb,
    analysis: BarChart3,
    general: Brain,
};

const typeLabels = {
    coding: 'Coding Challenge',
    scenario: 'Real-World Scenario',
    design: 'Design Task',
    strategy: 'Strategy Question',
    analysis: 'Data Analysis',
    general: 'General',
};

export default function InterviewPage() {
    const { api, addToast, state } = useApp();
    const navigate = useNavigate();
    const { jobId } = useParams();
    const [searchParams] = useSearchParams();

    // States
    const [phase, setPhase] = useState('loading'); // loading | intro | question | feedback | results
    const [job, setJob] = useState(null);
    const [interview, setInterview] = useState(null);
    const [currentQIndex, setCurrentQIndex] = useState(0);
    const [answer, setAnswer] = useState('');
    const [evaluating, setEvaluating] = useState(false);
    const [starting, setStarting] = useState(false);
    const [currentFeedback, setCurrentFeedback] = useState(null);
    const [completing, setCompleting] = useState(false);

    // Match score from URL params or state
    const matchScore = parseInt(searchParams.get('match') || '0');

    // Load job data and check interview status
    useEffect(() => {
        loadData();
    }, [jobId]);

    const loadData = async () => {
        try {
            // Fetch job details
            const jobData = await api.getJobDetail(jobId);
            if (jobData.success) {
                setJob(jobData.job);
            } else {
                addToast('Job not found', 'error');
                navigate('/dashboard/jobs');
                return;
            }

            // Check existing interview status
            const statusData = await api.getInterviewStatus(jobId);
            if (statusData.success && statusData.hasInterview) {
                if (statusData.status === 'in_progress') {
                    // Resume interview
                    const detail = await api.getInterviewDetail(statusData.interviewId);
                    if (detail.success) {
                        setInterview(detail.interview);
                        setCurrentQIndex(detail.interview.currentQuestion || 0);
                        setPhase('question');
                        return;
                    }
                } else if (statusData.status === 'passed' || statusData.status === 'failed' || statusData.status === 'completed') {
                    const detail = await api.getInterviewDetail(statusData.interviewId);
                    if (detail.success) {
                        setInterview(detail.interview);
                        setPhase('results');
                        return;
                    }
                }
            }

            setPhase('intro');
        } catch (err) {
            console.error('Load interview data error:', err);
            addToast('Failed to load interview data', 'error');
            setPhase('intro');
        }
    };

    // Start interview
    const handleStart = async () => {
        setStarting(true);
        try {
            const data = await api.startInterview(jobId, matchScore, state.userSkills || []);

            if (data.success) {
                setInterview(data.interview);
                if (data.alreadyPassed) {
                    setPhase('results');
                } else if (data.resumed) {
                    setCurrentQIndex(data.interview.currentQuestion || 0);
                    setPhase('question');
                    addToast('Resuming your interview', 'info');
                } else {
                    setCurrentQIndex(0);
                    setPhase('question');
                    addToast('Interview started! Good luck! 🍀', 'success');
                }
            }
        } catch (err) {
            const msg = err.message || 'Failed to start interview';
            addToast(msg, 'error');
        } finally {
            setStarting(false);
        }
    };

    // Submit answer
    const handleSubmit = async () => {
        if (!answer.trim()) {
            addToast('Please provide an answer before submitting', 'error');
            return;
        }

        setEvaluating(true);
        try {
            const data = await api.evaluateAnswer(interview._id, currentQIndex, answer);

            if (data.success) {
                setInterview(data.interview);
                setCurrentFeedback(data.evaluation);
                setPhase('feedback');
            }
        } catch (err) {
            addToast(err.message || 'Failed to evaluate answer', 'error');
        } finally {
            setEvaluating(false);
        }
    };

    // Next question or complete
    const handleNext = async () => {
        const nextIndex = currentQIndex + 1;

        if (nextIndex >= interview.totalQuestions) {
            // Complete interview
            setCompleting(true);
            try {
                const data = await api.completeInterview(interview._id);
                if (data.success) {
                    setInterview(data.interview);
                    setPhase('results');
                    if (data.interview.passed) {
                        addToast('Congratulations! You passed! 🎉', 'success');
                    }
                }
            } catch (err) {
                addToast(err.message || 'Failed to complete interview', 'error');
            } finally {
                setCompleting(false);
            }
        } else {
            setCurrentQIndex(nextIndex);
            setAnswer('');
            setCurrentFeedback(null);
            setPhase('question');
        }
    };

    const wordCount = answer.split(/\s+/).filter(Boolean).length;

    // ===== RENDER PHASES =====

    if (phase === 'loading') {
        return (
            <div className="interview-page">
                <div className="interview-loading">
                    <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                    <p>Preparing your interview...</p>
                </div>
            </div>
        );
    }

    // ---- INTRO SCREEN ----
    if (phase === 'intro') {
        const isLocked = matchScore < 60;

        return (
            <div className="interview-page">
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/dashboard/jobs/${jobId}`)} style={{ marginBottom: 'var(--space-4)' }}>
                        <ArrowLeft size={16} /> Back to Job
                    </button>
                </motion.div>

                <motion.div
                    className="interview-intro"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                >
                    <div className="interview-intro-icon">
                        {isLocked ? <Lock size={40} color="white" /> : <Brain size={40} color="white" />}
                    </div>

                    <h1>{isLocked ? 'Interview Locked' : 'Practical Interview'}</h1>
                    <p className="interview-intro-subtitle">
                        {isLocked
                            ? `Your current match score is ${matchScore}%. You need at least 60% to unlock the practical interview. Improve your profile and skills to qualify.`
                            : `Prove your skills with a hands-on practical interview for ${job?.title || 'this position'}. Answer real-world questions tailored to the role.`
                        }
                    </p>

                    {!isLocked && (
                        <>
                            <div className="interview-meta-grid">
                                <div className="interview-meta-item">
                                    <div className="interview-meta-icon">📝</div>
                                    <div className="interview-meta-label">Questions</div>
                                    <div className="interview-meta-value">3</div>
                                </div>
                                <div className="interview-meta-item">
                                    <div className="interview-meta-icon">🎯</div>
                                    <div className="interview-meta-label">Your Match</div>
                                    <div className="interview-meta-value" style={{ color: 'var(--accent-500)' }}>{matchScore}%</div>
                                </div>
                                <div className="interview-meta-item">
                                    <div className="interview-meta-icon">⚡</div>
                                    <div className="interview-meta-label">Pass Score</div>
                                    <div className="interview-meta-value">70%</div>
                                </div>
                            </div>

                            <div className="interview-rules">
                                <h3><Shield size={18} /> Interview Guidelines</h3>
                                <ul>
                                    <li><CheckCircle size={14} /> Answer each question with practical, detailed responses</li>
                                    <li><CheckCircle size={14} /> Include code, examples, or specific approaches when relevant</li>
                                    <li><CheckCircle size={14} /> You'll receive instant AI feedback after each answer</li>
                                    <li><CheckCircle size={14} /> Score 70% or higher overall to pass and unlock applications</li>
                                    <li><AlertTriangle size={14} /> Failed attempts have a 24-hour cooldown before retry</li>
                                </ul>
                            </div>

                            <button
                                className="btn btn-primary interview-start-btn"
                                onClick={handleStart}
                                disabled={starting}
                            >
                                {starting ? (
                                    <><Loader size={20} className="spin" /> Generating Questions...</>
                                ) : (
                                    <><Zap size={20} /> Start Practical Interview</>
                                )}
                            </button>
                        </>
                    )}

                    {isLocked && (
                        <button
                            className="btn btn-secondary"
                            onClick={() => navigate('/dashboard/cv-analysis')}
                            style={{ marginTop: 'var(--space-4)' }}
                        >
                            <Target size={16} /> Improve My Profile
                        </button>
                    )}
                </motion.div>
            </div>
        );
    }

    // ---- QUESTION SCREEN ----
    if (phase === 'question' && interview) {
        const question = interview.questions[currentQIndex];
        if (!question) return null;

        const TypeIcon = typeIcons[question.questionType] || Brain;
        const progressPct = ((currentQIndex) / interview.totalQuestions) * 100;

        return (
            <div className="interview-page">
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/dashboard/jobs/${jobId}`)} style={{ marginBottom: 'var(--space-4)' }}>
                        <ArrowLeft size={16} /> Save & Exit
                    </button>
                </motion.div>

                {/* Progress */}
                <div className="interview-progress">
                    <div className="interview-progress-header">
                        <span className="interview-progress-label">
                            Question {currentQIndex + 1} of {interview.totalQuestions}
                        </span>
                        <div className="interview-progress-steps">
                            {interview.questions.map((q, i) => (
                                <span key={i} style={{
                                    width: 8, height: 8, borderRadius: '50%', display: 'inline-block',
                                    background: i < currentQIndex ? 'var(--accent-500)' :
                                        i === currentQIndex ? 'var(--primary-500)' : 'var(--surface-3)'
                                }} />
                            ))}
                        </div>
                    </div>
                    <div className="interview-progress-bar">
                        <div className="interview-progress-fill" style={{ width: `${progressPct}%` }} />
                    </div>
                </div>

                {/* Question Card */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentQIndex}
                        className="interview-question-card"
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30 }}
                        transition={{ duration: 0.35 }}
                    >
                        <div className="interview-question-header">
                            <div className="interview-question-number">
                                <div className="interview-question-badge">{currentQIndex + 1}</div>
                                <span className="interview-question-type">
                                    <TypeIcon size={12} />
                                    {typeLabels[question.questionType] || 'Question'}
                                </span>
                            </div>
                            <span className={`interview-question-difficulty ${question.difficulty}`}>
                                {question.difficulty === 'easy' ? '🟢' : question.difficulty === 'hard' ? '🔴' : '🟡'}
                                {' '}{question.difficulty}
                            </span>
                        </div>

                        <div className="interview-question-text">
                            {question.questionText}
                        </div>

                        <div className="interview-answer-area">
                            <label className="interview-answer-label">
                                <Send size={14} /> Your Answer
                            </label>
                            <textarea
                                className="interview-answer-textarea"
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                placeholder="Write your detailed answer here. Include code, examples, and explanations as needed..."
                                disabled={evaluating}
                            />
                            <div className="interview-answer-footer">
                                <span className="interview-word-count">{wordCount} words</span>
                                <button
                                    className="btn btn-primary interview-submit-btn"
                                    onClick={handleSubmit}
                                    disabled={evaluating || !answer.trim()}
                                >
                                    {evaluating ? (
                                        <><Loader size={16} className="spin" /> Evaluating...</>
                                    ) : (
                                        <><CheckCircle size={16} /> Submit Answer</>
                                    )}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </AnimatePresence>
            </div>
        );
    }

    // ---- FEEDBACK SCREEN ----
    if (phase === 'feedback' && currentFeedback && interview) {
        const question = interview.questions[currentQIndex];
        const score = currentFeedback.score || 0;
        const scoreClass = score >= 70 ? 'high' : score >= 50 ? 'mid' : 'low';
        const isLast = currentQIndex + 1 >= interview.totalQuestions;

        return (
            <div className="interview-page">
                <motion.div
                    className="interview-progress"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                >
                    <div className="interview-progress-header">
                        <span className="interview-progress-label">
                            Question {currentQIndex + 1} of {interview.totalQuestions} — Feedback
                        </span>
                    </div>
                    <div className="interview-progress-bar">
                        <div className="interview-progress-fill" style={{ width: `${((currentQIndex + 1) / interview.totalQuestions) * 100}%` }} />
                    </div>
                </motion.div>

                <motion.div
                    className="interview-question-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    {/* Collapsed question */}
                    <div className="interview-review-q" style={{ marginBottom: 'var(--space-4)', fontStyle: 'italic', opacity: 0.7 }}>
                        Q: {question?.questionText?.substring(0, 150)}...
                    </div>

                    {/* Feedback */}
                    <div className="interview-feedback">
                        <div className="interview-feedback-header">
                            <div className="interview-feedback-score">
                                <div className={`interview-score-circle ${scoreClass}`}>
                                    {score}
                                </div>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: 'var(--text-base)' }}>
                                        {score >= 70 ? 'Great Job!' : score >= 50 ? 'Decent Effort' : 'Needs Improvement'}
                                    </div>
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                        Score: {score}/100
                                    </div>
                                </div>
                            </div>
                        </div>

                        <p className="interview-feedback-text">{currentFeedback.feedback}</p>

                        <div className="interview-feedback-lists">
                            {currentFeedback.strengths?.length > 0 && (
                                <div className="interview-feedback-list strengths">
                                    <h4><CheckCircle size={14} /> Strengths</h4>
                                    <ul>
                                        {currentFeedback.strengths.map((s, i) => <li key={i}>{s}</li>)}
                                    </ul>
                                </div>
                            )}
                            {currentFeedback.weaknesses?.length > 0 && (
                                <div className="interview-feedback-list weaknesses">
                                    <h4><AlertTriangle size={14} /> Areas to Improve</h4>
                                    <ul>
                                        {currentFeedback.weaknesses.map((w, i) => <li key={i}>{w}</li>)}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>

                    <button
                        className="btn btn-primary interview-next-btn"
                        onClick={handleNext}
                        disabled={completing}
                    >
                        {completing ? (
                            <><Loader size={16} className="spin" /> Calculating Results...</>
                        ) : isLast ? (
                            <><Trophy size={16} /> See Final Results</>
                        ) : (
                            <><ArrowRight size={16} /> Next Question</>
                        )}
                    </button>
                </motion.div>
            </div>
        );
    }

    // ---- RESULTS SCREEN ----
    if (phase === 'results' && interview) {
        const passed = interview.passed;
        const summary = interview.resultSummary || {};

        return (
            <div className="interview-page">
                <motion.div
                    className="interview-results"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5 }}
                >
                    <div className={`interview-result-icon ${passed ? 'passed' : 'failed'}`}>
                        {passed ? '🎉' : '💪'}
                    </div>

                    <h1>{passed ? 'Interview Passed!' : 'Keep Improving!'}</h1>

                    <div className={`interview-result-score ${passed ? 'passed' : 'failed'}`}>
                        {interview.finalScore}%
                    </div>

                    <p className="interview-result-message">
                        {summary.overallFeedback || (passed
                            ? 'Congratulations! You demonstrated strong practical skills.'
                            : `You need ${interview.passingThreshold}% to pass. Review the feedback and try again.`
                        )}
                    </p>

                    {passed && (
                        <motion.div
                            className="interview-badge-earned"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.3, type: 'spring' }}
                        >
                            <Award size={18} /> Interview Verified Badge Earned!
                        </motion.div>
                    )}

                    {/* Summary Cards */}
                    <div className="interview-result-summary">
                        {summary.strongAreas?.length > 0 && (
                            <div className="interview-result-card">
                                <h3><Star size={18} style={{ color: 'var(--accent-500)' }} /> Strong Areas</h3>
                                <ul>
                                    {summary.strongAreas.map((area, i) => <li key={i}>{area}</li>)}
                                </ul>
                            </div>
                        )}

                        {summary.weakAreas?.length > 0 && (
                            <div className="interview-result-card">
                                <h3><AlertTriangle size={18} style={{ color: 'var(--warning-500)' }} /> Areas to Improve</h3>
                                <ul>
                                    {summary.weakAreas.map((area, i) => <li key={i}>{area}</li>)}
                                </ul>
                            </div>
                        )}

                        {summary.recommendations?.length > 0 && (
                            <div className="interview-result-card">
                                <h3><Lightbulb size={18} style={{ color: 'var(--primary-500)' }} /> Next Steps</h3>
                                <ul>
                                    {summary.recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
                                </ul>
                            </div>
                        )}
                    </div>

                    {/* Question Review */}
                    <div className="interview-questions-review">
                        <h3>Question Breakdown</h3>
                        {interview.questions.map((q, i) => {
                            const qScore = q.score || 0;
                            const cls = qScore >= 70 ? 'high' : qScore >= 50 ? 'mid' : 'low';
                            return (
                                <motion.div
                                    key={i}
                                    className="interview-review-item"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 * i }}
                                >
                                    <div className="interview-review-header">
                                        <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                                            Q{i + 1}: {typeLabels[q.questionType] || 'Question'}
                                        </span>
                                        <span className={`interview-review-score ${cls}`}>
                                            {qScore}%
                                        </span>
                                    </div>
                                    <div className="interview-review-q">{q.questionText}</div>
                                    {q.feedback && (
                                        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', lineHeight: 1.6 }}>
                                            {q.feedback}
                                        </p>
                                    )}
                                </motion.div>
                            );
                        })}
                    </div>

                    {/* Actions */}
                    <div className="interview-result-actions" style={{ marginTop: 'var(--space-8)' }}>
                        {passed ? (
                            <button
                                className="btn btn-primary btn-lg"
                                onClick={() => navigate(`/dashboard/jobs/${jobId}`)}
                            >
                                <Send size={18} /> Apply to This Job
                            </button>
                        ) : (
                            <>
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => navigate(`/dashboard/jobs/${jobId}`)}
                                >
                                    <ArrowLeft size={16} /> Back to Job
                                </button>
                                <button
                                    className="btn btn-primary"
                                    onClick={() => navigate('/dashboard/skill-gaps')}
                                >
                                    <Target size={16} /> Improve Skills
                                </button>
                            </>
                        )}
                        <button
                            className="btn btn-ghost"
                            onClick={() => navigate('/dashboard/jobs')}
                        >
                            Browse More Jobs
                        </button>
                    </div>
                </motion.div>
            </div>
        );
    }

    return null;
}
