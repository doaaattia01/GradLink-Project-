import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Sparkles, Bot, User, Send, FileUp, Loader, 
    CheckCircle, ArrowRight, X, GraduationCap,
    Trophy, Zap, Briefcase, Star, Info, List,
    ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import './OnboardingPage.css';

const STEPS = {
    CHOICE: 'choice',
    WELCOME: 'welcome',
    FIELD_SELECTION: 'field_selection',
    CV_CHECK: 'cv_check',
    CV_UPLOAD: 'cv_upload',
    CV_ANALYZING: 'cv_analyzing',
    ROLE_CONFIRMATION: 'role_confirmation',
    CV_CREATION: 'cv_creation',
    SKILL_GAP: 'skill_gap',
    SUMMARY: 'summary',
    MANUAL_SELECTION: 'manual_selection'
};

const CHAT_QUESTIONS = [
    { 
        id: 'education', 
        question: 'What is your current education level?', 
        field: 'education',
        options: ['Student', 'Fresh Graduate', 'Master\'s Student', 'PhD Candidate', 'Self-Taught']
    },
    { 
        id: 'experience', 
        question: 'How much professional experience do you have?', 
        field: 'experience',
        options: ['No Experience', '1-2 Internships', 'Freelance Work', 'Junior (1-2 years)', 'Mid-level (3+ years)']
    },
    { 
        id: 'skills', 
        question: 'Which of these core skills do you already have?', 
        field: 'skills',
        multiSelect: true
    },
];

export default function OnboardingPage() {
    const { state, dispatch, api, addToast, CAREER_TRACKS } = useApp();
    const navigate = useNavigate();
    
    const [currentStep, setCurrentStep] = useState(STEPS.CHOICE);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [collectedData, setCollectedData] = useState({ skills: [] });
    const [uploading, setUploading] = useState(false);
    const [selectedTrack, setSelectedTrack] = useState(null);
    const [manualLoading, setManualLoading] = useState(false);
    const [useCustomSkill, setUseCustomSkill] = useState(false);
    const [customSkill, setCustomSkill] = useState('');
    
    const messages = state.chatMessages;
    const messagesEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const activeTrackId = selectedTrack || state.user?.selectedCareerTrack || state.selectedCareerTrack?.id || null;

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (currentStep !== STEPS.CHOICE && currentStep !== STEPS.MANUAL_SELECTION) {
            scrollToBottom();
        }
    }, [messages, isTyping, currentStep]);

    // Initialize conversation
    const startAIChat = () => {
        setCurrentStep(STEPS.WELCOME);
        if (messages.length === 0) {
            addAssistantMessage(`👋 Hi ${state.user?.name}! I'm GradLink AI, your personal career guide.`);
            setTimeout(() => {
                addAssistantMessage("To give you the best advice, I need to know which career field you're aiming for. Which one interests you most?");
                setCurrentStep(STEPS.FIELD_SELECTION);
            }, 1000);
        }
    };

    const addAssistantMessage = (content) => {
        dispatch({
            type: 'ADD_CHAT_MESSAGE',
            payload: { role: 'assistant', content, timestamp: new Date().toISOString() }
        });
    };

    const addUserMessage = (content) => {
        dispatch({
            type: 'ADD_CHAT_MESSAGE',
            payload: { role: 'user', content, timestamp: new Date().toISOString() }
        });
    };

    const handleOptionSelect = async (option, field) => {
        addUserMessage(option);
        setIsTyping(true);

        if (currentStep === STEPS.FIELD_SELECTION) {
            const track = Object.values(CAREER_TRACKS).find(t => t.title === option);
            if (track) {
                setSelectedTrack(track.id);
                const data = await api.updateCareerTrack(track.id);
                if (data.success && data.user) {
                    dispatch({ type: 'UPDATE_USER', payload: data.user });
                }
                dispatch({ type: 'SELECT_CAREER_TRACK', payload: track.id });
                
                setTimeout(() => {
                    addAssistantMessage(`Excellent choice! **${track.title}** is a great field. Now, do you currently have a CV ready to upload?`);
                    setCurrentStep(STEPS.CV_CHECK);
                    setIsTyping(false);
                }, 1000);
            }
        } else if (currentStep === STEPS.CV_CHECK) {
            setTimeout(() => {
                if (option === 'Yes, upload it') {
                    addAssistantMessage("Perfect! Please upload your CV (PDF or DOCX) so I can analyze it.");
                    setCurrentStep(STEPS.CV_UPLOAD);
                } else {
                    addAssistantMessage("No problem! Let's build your profile step-by-step. " + CHAT_QUESTIONS[0].question);
                    setCurrentStep(STEPS.CV_CREATION);
                    setCurrentQuestionIndex(0);
                }
                setIsTyping(false);
            }, 1000);
        } else if (currentStep === STEPS.CV_CREATION) {
            const currentQ = CHAT_QUESTIONS[currentQuestionIndex];
            const newData = { ...collectedData, [currentQ.field]: option };
            setCollectedData(newData);

            setTimeout(() => {
                const nextIdx = currentQuestionIndex + 1;
                if (nextIdx < CHAT_QUESTIONS.length) {
                    setCurrentQuestionIndex(nextIdx);
                    let nextQ = CHAT_QUESTIONS[nextIdx].question;
                    if (CHAT_QUESTIONS[nextIdx].id === 'skills') {
                        nextQ = `Based on the **${CAREER_TRACKS[selectedTrack]?.title}** track, which of these core skills do you already have? (Select all that apply)`;
                    }
                    addAssistantMessage(nextQ);
                } else {
                    processManualCV(newData);
                }
                setIsTyping(false);
            }, 1000);
        }
    };

    const handleSkillToggle = (skill) => {
        const currentSkills = [...collectedData.skills];
        const idx = currentSkills.indexOf(skill);
        if (idx > -1) {
            currentSkills.splice(idx, 1);
        } else {
            currentSkills.push(skill);
        }
        setCollectedData({ ...collectedData, skills: currentSkills });
    };

    const submitSkills = async () => {
        const trimmedCustomSkill = customSkill.trim();
        const nextSkills = [...collectedData.skills];
        if (useCustomSkill && trimmedCustomSkill && !nextSkills.includes(trimmedCustomSkill)) {
            nextSkills.push(trimmedCustomSkill);
        }

        if (nextSkills.length === 0) {
            addToast('Please select at least one skill', 'info');
            return;
        }
        setCollectedData({ ...collectedData, skills: nextSkills });
        try {
            const profile = await api.updateProfile({ manualSkills: nextSkills });
            if (profile.success) {
                dispatch({ type: 'UPDATE_USER', payload: profile.user });
            }
        } catch { }
        const skillString = nextSkills.join(', ');
        handleOptionSelect(skillString, 'skills');
    };

    const handleSend = async () => {
        const text = inputText.trim();
        if (!text) return;

        addUserMessage(text);
        setInputText('');
        setIsTyping(true);

        // General chat fallback
        try {
            const data = await api.sendChatMessage(text, messages);
            if (data.success) {
                addAssistantMessage(data.response);
            }
        } catch (err) {
            addAssistantMessage("I'm here to help! Let's continue with the onboarding steps.");
        }
        setIsTyping(false);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        setCurrentStep(STEPS.CV_ANALYZING);
        addAssistantMessage(`Analyzing your CV: **${file.name}**...`);
        
        try {
            const data = await api.uploadCV(file);
            if (data.success) {
                dispatch({ type: 'SET_CV_ANALYSIS', payload: data.analysis });
                dispatch({ type: 'UPDATE_USER', payload: data.user });
                
                setTimeout(() => {
                    addAssistantMessage(`Analysis complete! Your profile is now set up for **${CAREER_TRACKS[selectedTrack]?.title}**. Let's check your skill gaps.`);
                    showSkillGap();
                    setUploading(false);
                }, 1500);
            }
        } catch (err) {
            addToast(err.message || 'Failed to analyze CV', 'error');
            addAssistantMessage("Oops! I had trouble reading that file. Let's build your profile manually instead.");
            setCurrentStep(STEPS.CV_CREATION);
            setCurrentQuestionIndex(0);
            setUploading(false);
        }
    };

    const processManualCV = async (data) => {
        setIsTyping(true);
        addAssistantMessage("Thanks! Generating your professional profile and identifying skill gaps...");
        
        try {
            const cvText = `Education: ${data.education}\nSkills: ${data.skills}\nExperience: ${data.experience}`;
            const result = await api.analyzeText(cvText);
            
            if (result.success) {
                dispatch({ type: 'SET_CV_ANALYSIS', payload: result.analysis });
                dispatch({ type: 'UPDATE_USER', payload: result.user });

                setTimeout(() => {
                    addAssistantMessage("Profile built! Let's see what you need to learn to reach the next level.");
                    showSkillGap();
                    setIsTyping(false);
                }, 1500);
            }
        } catch (err) {
            addAssistantMessage("I've saved your info! Let's continue to your dashboard.");
            setTimeout(() => navigate('/dashboard'), 2000);
        }
    };

    const showSkillGap = () => {
        setCurrentStep(STEPS.SKILL_GAP);
        setIsTyping(true);
        
        setTimeout(() => {
            const gaps = state.skillGaps?.missing || ['React', 'System Design', 'Unit Testing'];
            const gapList = gaps.slice(0, 4).map(s => `• **${s}**: Essential for modern teams.`).join('\n');
            
            addAssistantMessage(`To become a competitive **${CAREER_TRACKS[activeTrackId]?.title || 'professional'}**, focus on these skills:\n\n${gapList}\n\nI've prepared a roadmap for you!`);
            
            setTimeout(() => {
                const experienceChoice = collectedData.experience || '';
                const isExperienced = ['1-2 Internships', 'Freelance Work', 'Junior (1-2 years)', 'Mid-level (3+ years)'].includes(experienceChoice);
                const category = experienceChoice
                    ? (isExperienced ? 'Experienced Graduate' : 'Fresh Graduate')
                    : 'Selected Career Track';
                
                addAssistantMessage(`Classification: **${category}**. We'll keep your **${CAREER_TRACKS[activeTrackId]?.title || 'chosen track'}** path as the source of truth and focus on ${isExperienced ? 'optimizing your current stack' : 'mastering the fundamentals'}.`);
                
                setTimeout(() => {
                    addAssistantMessage("Ready to see your dashboard? You can also upgrade to **Premium** later for direct recruiter matching!");
                    setCurrentStep(STEPS.SUMMARY);
                    setIsTyping(false);
                }, 1500);
            }, 1500);
        }, 1500);
    };

    const finishOnboarding = async () => {
        try {
            const data = await api.getMe();
            if (data.success) dispatch({ type: 'UPDATE_USER', payload: data.user });
        } catch { }
        navigate('/dashboard', { replace: true });
    };

    const handleManualContinue = async () => {
        if (!selectedTrack) {
            addToast('Please select a career track', 'error');
            return;
        }
        setManualLoading(true);
        try {
            const data = await api.updateCareerTrack(selectedTrack);
            if (data.success && data.user) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
                dispatch({ type: 'SELECT_CAREER_TRACK', payload: selectedTrack });
            }
            addToast('Career track selected! 🚀', 'success');
            navigate('/dashboard', { replace: true });
        } catch {
            addToast('Failed to save track', 'error');
        }
        setManualLoading(false);
    };

    const renderMarkdown = (text) => {
        if (!text) return '';
        return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>');
    };

    const tracks = Object.values(CAREER_TRACKS);

    return (
        <div className="onboarding-page">
            <div className="onboarding-bg">
                <div className="bg-glow bg-glow-1" />
                <div className="bg-glow bg-glow-2" />
            </div>

            <AnimatePresence mode="wait">
                {currentStep === STEPS.CHOICE && (
                    <motion.div key="choice" className="choice-container" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                        <div className="choice-header">
                            <div className="choice-logo"><Sparkles size={32} /></div>
                            <h1>Welcome to GradLink</h1>
                            <p>How would you like to set up your profile today?</p>
                        </div>
                        <div className="choice-grid">
                            <button className="choice-card chat" onClick={startAIChat}>
                                <div className="choice-card-icon"><Bot size={32} /></div>
                                <h3>Chat with AI</h3>
                                <p>Personalized CV building and skill gap analysis through guided choices.</p>
                                <span className="choice-badge">Recommended</span>
                            </button>
                            <button className="choice-card manual" onClick={() => setCurrentStep(STEPS.MANUAL_SELECTION)}>
                                <div className="choice-card-icon"><List size={32} /></div>
                                <h3>Quick Setup</h3>
                                <p>Manually choose your track and go straight to the dashboard.</p>
                            </button>
                        </div>
                    </motion.div>
                )}

                {currentStep === STEPS.MANUAL_SELECTION && (
                    <motion.div key="manual" className="manual-container" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                        <div className="manual-header">
                            <button className="btn btn-ghost back-btn" onClick={() => setCurrentStep(STEPS.CHOICE)}><X size={18} /> Back</button>
                            <h1>Choose Your Field</h1>
                            <p>Select the career track you want to follow.</p>
                        </div>
                        <div className="manual-grid">
                            {tracks.map(track => (
                                <div key={track.id} className={`manual-card ${selectedTrack === track.id ? 'selected' : ''}`} onClick={() => setSelectedTrack(track.id)}>
                                    <div className="manual-card-icon">{track.icon}</div>
                                    <h3>{track.title}</h3>
                                    <div className="manual-card-skills">
                                        {track.coreSkills.slice(0, 3).map(s => <span key={s} className="badge">{s}</span>)}
                                    </div>
                                    {selectedTrack === track.id && <div className="manual-card-check"><CheckCircle size={20} /></div>}
                                </div>
                            ))}
                        </div>
                        <div className="manual-footer">
                            <button className="btn btn-primary btn-lg" onClick={handleManualContinue} disabled={!selectedTrack || manualLoading}>
                                {manualLoading ? 'Saving...' : 'Continue'} <ArrowRight size={18} />
                            </button>
                        </div>
                    </motion.div>
                )}

                {currentStep !== STEPS.CHOICE && currentStep !== STEPS.MANUAL_SELECTION && (
                    <motion.div key="chat" className="onboarding-chat-wrapper" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                        <div className="onboarding-chat-container">
                            <div className="onboarding-chat-header">
                                <div className="header-brand">
                                    <div className="brand-icon"><Sparkles size={20} /></div>
                                    <div><div className="brand-name">GradLink AI</div><div className="brand-status"><span className="status-dot" /> Online</div></div>
                                </div>
                                <div className="header-steps">
                                    {Object.values(STEPS).slice(1, 8).map((step, i) => (
                                        <div key={step} className={`step-dot ${Object.values(STEPS).indexOf(currentStep) >= i + 1 ? 'active' : ''}`} />
                                    ))}
                                </div>
                            </div>

                            <div className="onboarding-messages">
                                <AnimatePresence initial={false}>
                                    {messages.map((msg, i) => (
                                        <motion.div key={i} className={`message-wrapper ${msg.role}`} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
                                            <div className="message-avatar">{msg.role === 'assistant' ? <Bot size={18} /> : <User size={18} />}</div>
                                            <div className="message-bubble">
                                                <div className="message-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                                {isTyping && (
                                    <div className="message-wrapper assistant">
                                        <div className="message-avatar"><Bot size={18} /></div>
                                        <div className="message-bubble typing"><span /><span /><span /></div>
                                    </div>
                                )}
                                
                                {/* INTERACTIVE CHOICES */}
                                {!isTyping && currentStep === STEPS.FIELD_SELECTION && (
                                    <div className="chat-options-grid">
                                        {tracks.map(t => (
                                            <button key={t.id} className="chat-option-btn" onClick={() => handleOptionSelect(t.title, 'field')}>
                                                <span className="option-icon">{t.icon}</span> {t.title}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {!isTyping && currentStep === STEPS.CV_CHECK && (
                                    <div className="chat-options-list">
                                        <button className="chat-option-btn" onClick={() => handleOptionSelect('Yes, upload it', 'cv_check')}>
                                            <FileUp size={16} /> Yes, upload it
                                        </button>
                                        <button className="chat-option-btn" onClick={() => handleOptionSelect('No, build manually', 'cv_check')}>
                                            <List size={16} /> No, build manually
                                        </button>
                                    </div>
                                )}

                                {!isTyping && currentStep === STEPS.CV_CREATION && (
                                    <div className="chat-options-container">
                                        {CHAT_QUESTIONS[currentQuestionIndex].id !== 'skills' ? (
                                            <div className="chat-options-list">
                                                {CHAT_QUESTIONS[currentQuestionIndex].options.map(opt => (
                                                    <button key={opt} className="chat-option-btn" onClick={() => handleOptionSelect(opt, CHAT_QUESTIONS[currentQuestionIndex].field)}>
                                                        {opt}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="chat-skills-selector">
                                                <div className="chat-options-grid">
                                                    {CAREER_TRACKS[selectedTrack]?.coreSkills.map(skill => (
                                                        <button 
                                                            key={skill} 
                                                            className={`chat-option-btn ${collectedData.skills.includes(skill) ? 'selected' : ''}`}
                                                            onClick={() => handleSkillToggle(skill)}
                                                        >
                                                            {skill}
                                                        </button>
                                                    ))}
                                                    <button
                                                        type="button"
                                                        className={`chat-option-btn ${useCustomSkill ? 'selected' : ''}`}
                                                        onClick={() => setUseCustomSkill(prev => !prev)}
                                                    >
                                                        Other (specify)
                                                    </button>
                                                </div>
                                                {useCustomSkill && (
                                                    <div className="input-wrapper mt-4">
                                                        <input
                                                            type="text"
                                                            value={customSkill}
                                                            onChange={(e) => setCustomSkill(e.target.value)}
                                                            placeholder="Type your skill"
                                                        />
                                                    </div>
                                                )}
                                                <button className="btn btn-primary btn-block mt-4" onClick={submitSkills}>
                                                    Confirm Skills <ChevronRight size={18} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {currentStep === STEPS.CV_UPLOAD && !uploading && (
                                    <div className="message-actions">
                                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf,.docx" style={{ display: 'none' }} />
                                        <button className="btn btn-primary" onClick={() => fileInputRef.current.click()}><FileUp size={18} /> Select File</button>
                                    </div>
                                )}

                                {currentStep === STEPS.SUMMARY && (
                                    <div className="message-actions">
                                        <button className="btn btn-primary btn-lg" onClick={finishOnboarding}>Go to Dashboard <ArrowRight size={18} /></button>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            <div className="onboarding-input-container">
                                <div className="input-wrapper">
                                    <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="Ask AI anything..." disabled={isTyping} />
                                    <button className="send-button" onClick={handleSend} disabled={!inputText.trim() || isTyping}><Send size={18} /></button>
                                </div>
                            </div>
                        </div>

                        <div className="onboarding-sidebar-info">
                            <div className="info-card">
                                <div className="info-icon"><Trophy size={24} /></div>
                                <h3>Readiness</h3>
                                <div className="info-value">{state.scores?.careerReadiness || 0}%</div>
                            </div>
                            <div className="info-card">
                                <div className="info-icon"><Zap size={24} /></div>
                                <h3>Level</h3>
                                <div className="info-value">{state.level}</div>
                            </div>
                            {selectedTrack && (
                                <div className="info-card">
                                    <div className="info-icon">{CAREER_TRACKS[selectedTrack].icon}</div>
                                    <h3>Target Field</h3>
                                    <p>{CAREER_TRACKS[selectedTrack].title}</p>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
