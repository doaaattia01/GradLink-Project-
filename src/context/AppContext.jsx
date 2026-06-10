import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import api from '../services/api.js';

const AppContext = createContext(null);

const CAREER_TRACKS = {
    frontend: {
        id: 'frontend', title: 'Frontend Developer', icon: '🎨',
        coreSkills: ['JavaScript', 'React', 'HTML', 'CSS', 'TypeScript', 'Git', 'Responsive Design', 'REST'],
        optionalSkills: ['Vue', 'Angular', 'Tailwind', 'GraphQL', 'Testing', 'Docker', 'Figma'],
        experienceBenchmarks: { projects: 3, internships: 1, certifications: 1 },
        description: 'Build beautiful, responsive web interfaces using modern frameworks and tools.'
    },
    backend: {
        id: 'backend', title: 'Backend Developer', icon: '⚙️',
        coreSkills: ['Node', 'Express', 'Python', 'SQL', 'MongoDB', 'REST', 'Git', 'Docker'],
        optionalSkills: ['GraphQL', 'AWS', 'Kubernetes', 'CI/CD', 'Testing', 'PostgreSQL', 'Redis'],
        experienceBenchmarks: { projects: 3, internships: 1, certifications: 1 },
        description: 'Design and build scalable server-side applications and APIs.'
    },
    fullstack: {
        id: 'fullstack', title: 'Full Stack Developer', icon: '🚀',
        coreSkills: ['JavaScript', 'React', 'Node', 'Express', 'MongoDB', 'HTML', 'CSS', 'Git', 'REST'],
        optionalSkills: ['TypeScript', 'Docker', 'AWS', 'GraphQL', 'Testing', 'CI/CD', 'PostgreSQL'],
        experienceBenchmarks: { projects: 4, internships: 1, certifications: 2 },
        description: 'Master both frontend and backend to build complete web applications.'
    },
    'data-analyst': {
        id: 'data-analyst', title: 'Data Analyst', icon: '📊',
        coreSkills: ['Python', 'SQL', 'Data Analysis', 'Excel', 'Tableau', 'Statistics'],
        optionalSkills: ['Machine Learning', 'R', 'Power BI', 'Git', 'AWS'],
        experienceBenchmarks: { projects: 2, internships: 1, certifications: 1 },
        description: 'Transform data into actionable insights for business decisions.'
    },
    'data-scientist': {
        id: 'data-scientist', title: 'Data Scientist', icon: '🧬',
        coreSkills: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Data Analysis'],
        optionalSkills: ['Docker', 'AWS', 'Kubernetes', 'Git', 'R', 'Deep Learning'],
        experienceBenchmarks: { projects: 3, internships: 1, certifications: 2 },
        description: 'Apply ML and statistical methods to solve complex problems.'
    },
    uiux: {
        id: 'uiux', title: 'UI/UX Designer', icon: '✨',
        coreSkills: ['Figma', 'CSS', 'HTML', 'Responsive Design', 'User Research'],
        optionalSkills: ['JavaScript', 'React', 'Tailwind', 'Adobe XD', 'Prototyping'],
        experienceBenchmarks: { projects: 4, internships: 1, certifications: 1 },
        description: 'Design intuitive, delightful user experiences and interfaces.'
    },
    devops: {
        id: 'devops', title: 'DevOps Engineer', icon: '🔧',
        coreSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git', 'Linux'],
        optionalSkills: ['Python', 'Terraform', 'Ansible', 'Monitoring', 'Bash'],
        experienceBenchmarks: { projects: 2, internships: 1, certifications: 2 },
        description: 'Automate deployment pipelines and infrastructure management.'
    },
    mobile: {
        id: 'mobile', title: 'Mobile Developer', icon: '📱',
        coreSkills: ['JavaScript', 'React', 'TypeScript', 'Git', 'REST', 'Mobile Development'],
        optionalSkills: ['Swift', 'Kotlin', 'Flutter', 'Firebase', 'Testing', 'Docker'],
        experienceBenchmarks: { projects: 3, internships: 1, certifications: 1 },
        description: 'Build performant mobile applications for iOS and Android.'
    },
};

const SUBSCRIPTION_TIERS = {
    free: {
        id: 'free', name: 'Starter', price: 0, period: 'forever',
        features: ['Basic CV Analysis', '1 Career Track', 'Skill Gap Overview', 'Career Readiness Score', 'Community Access'],
        limits: { cvUploads: 3, analyses: 1, enhancements: 0, chatMessages: 10 },
        cta: 'Get Started Free', popular: false,
    },
    pro: {
        id: 'pro', name: 'Professional', price: 19, period: 'month',
        features: ['Detailed AI Analysis', 'All Career Tracks', 'Skill Gap Intelligence', 'Learning Paths', 'CV Enhancement', 'Growth Tracking', 'Priority Support'],
        limits: { cvUploads: 20, analyses: 10, enhancements: 5, chatMessages: 100 },
        cta: 'Start Pro Trial', popular: true,
    },
    premium: {
        id: 'premium', name: 'Premium', price: 39, period: 'month',
        features: ['Unlimited AI Optimization', 'Career Tracking Insights', 'AI Career Advisor Chat', 'Custom Career Paths', 'Performance Reports', 'Admin Dashboard', 'Dedicated Support', 'API Access'],
        limits: { cvUploads: -1, analyses: -1, enhancements: -1, chatMessages: -1 },
        cta: 'Go Premium', popular: false,
    }
};

const INITIAL_STATE = {
    // Auth
    user: null,
    isAuthenticated: false,
    authLoading: true, // loading auth state on mount

    // UI
    theme: 'dark',
    sidebarOpen: true,
    activeModal: null,
    toasts: [],

    // Career
    selectedCareerTrack: null,
    careerTracks: CAREER_TRACKS,

    // CV
    cvFile: null,
    cvData: null,
    cvAnalysis: null,
    enhancedCV: null,
    isAnalyzing: false,
    currentAnalysisId: null,

    // Scores
    scores: null,
    scoreHistory: [],

    // Skills
    userSkills: [],
    skillGaps: null,

    // Learning
    learningPaths: [],
    completedCourses: [],
    inProgressCourses: [],

    // Subscription
    subscription: SUBSCRIPTION_TIERS.free,
    subscriptionTiers: SUBSCRIPTION_TIERS,

    // Chat
    chatMessages: [],
    isChatOpen: false,

    // Gamification
    level: 'Beginner',
    xp: 0,
    badges: [],
};

function appReducer(state, action) {
    switch (action.type) {
        case 'SET_THEME':
            return { ...state, theme: action.payload };
        case 'TOGGLE_SIDEBAR':
            return { ...state, sidebarOpen: !state.sidebarOpen };
        case 'SET_MODAL':
            return { ...state, activeModal: action.payload };
        case 'ADD_TOAST':
            return { ...state, toasts: [...state.toasts, { id: Date.now(), ...action.payload }] };
        case 'REMOVE_TOAST':
            return { ...state, toasts: state.toasts.filter(t => t.id !== action.payload) };

        // Auth
        case 'AUTH_LOADING':
            return { ...state, authLoading: action.payload };
        case 'LOGIN':
            return {
                ...state,
                user: action.payload,
                isAuthenticated: true,
                authLoading: false,
                selectedCareerTrack: action.payload.selectedCareerTrack ? CAREER_TRACKS[action.payload.selectedCareerTrack] : null,
                xp: action.payload.xp || 0,
                level: action.payload.level || 'Beginner',
                badges: action.payload.badges || [],
                inProgressCourses: action.payload.inProgressCourses || [],
                completedCourses: action.payload.completedCourses || [],
                subscription: SUBSCRIPTION_TIERS[action.payload.subscription?.tier] || SUBSCRIPTION_TIERS.free,
                theme: action.payload.settings?.theme || state.theme,
            };
        case 'LOGOUT':
            return { ...INITIAL_STATE, theme: state.theme, authLoading: false };
        case 'UPDATE_USER':
            return {
                ...state,
                user: { ...state.user, ...action.payload },
                xp: action.payload.xp ?? state.xp,
                level: action.payload.level ?? state.level,
                badges: action.payload.badges ?? state.badges,
            };

        // Career track
        case 'SELECT_CAREER_TRACK':
            return { ...state, selectedCareerTrack: CAREER_TRACKS[action.payload] || null };

        // CV
        case 'SET_CV_FILE':
            return { ...state, cvFile: action.payload };
        case 'SET_ANALYZING':
            return { ...state, isAnalyzing: action.payload };
        case 'SET_CV_ANALYSIS':
            return {
                ...state,
                cvAnalysis: action.payload.analysis,
                cvData: action.payload.extractedData,
                scores: action.payload.scores,
                skillGaps: action.payload.skillGaps,
                userSkills: action.payload.extractedData?.skills || [],
                learningPaths: action.payload.learningPaths || [],
                currentAnalysisId: action.payload.id || null,
                isAnalyzing: false,
                scoreHistory: [
                    ...state.scoreHistory,
                    { date: new Date().toISOString(), ...action.payload.scores }
                ],
            };
        case 'SET_ENHANCED_CV':
            return { ...state, enhancedCV: action.payload };

        // Learning
        case 'COMPLETE_COURSE': {
            const course = action.payload;
            const newInProgress = state.inProgressCourses.filter(c => c.title !== course.title);
            const alreadyCompleted = state.completedCourses.find(c => c.title === course.title);
            return {
                ...state,
                inProgressCourses: newInProgress,
                completedCourses: alreadyCompleted ? state.completedCourses : [...state.completedCourses, course],
            };
        }
        case 'START_COURSE': {
            const alreadyStarted = state.inProgressCourses.find(c => c.title === action.payload.title);
            if (alreadyStarted) return state;
            return {
                ...state,
                inProgressCourses: [...state.inProgressCourses, action.payload],
            };
        }
        case 'UPDATE_COURSE_PROGRESS':
            return {
                ...state,
                inProgressCourses: state.inProgressCourses.map((course) =>
                    course.title === action.payload.title ? { ...course, ...action.payload } : course
                ),
            };

        // Subscription
        case 'SET_SUBSCRIPTION':
            return { ...state, subscription: SUBSCRIPTION_TIERS[action.payload] || state.subscription };

        // Chat
        case 'ADD_CHAT_MESSAGE':
            return { ...state, chatMessages: [...state.chatMessages, action.payload] };
        case 'SET_CHAT_MESSAGES':
            return { ...state, chatMessages: action.payload };
        case 'TOGGLE_CHAT':
            return { ...state, isChatOpen: !state.isChatOpen };

        // Gamification
        case 'ADD_BADGE':
            if (state.badges.find(b => b.id === action.payload.id)) return state;
            return { ...state, badges: [...state.badges, action.payload] };
        case 'SET_LEVEL':
            return { ...state, level: action.payload };

        // Score history from backend
        case 'SET_SCORE_HISTORY':
            return { ...state, scoreHistory: action.payload };

        // Restore full analysis from backend
        case 'RESTORE_ANALYSIS':
            return {
                ...state,
                cvAnalysis: action.payload.analysis,
                cvData: action.payload.extractedData,
                scores: action.payload.scores,
                skillGaps: action.payload.skillGaps,
                userSkills: action.payload.extractedData?.skills || [],
                learningPaths: action.payload.learningPaths || [],
                enhancedCV: action.payload.enhancedCV || null,
                currentAnalysisId: action.payload._id || action.payload.id || null,
            };

        default:
            return state;
    }
}

export function AppProvider({ children }) {
    const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);

    // ===== BOOT: Check if user is already logged in =====
    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem('gradlink_token');
            if (!token) {
                dispatch({ type: 'AUTH_LOADING', payload: false });
                return;
            }

            try {
                const data = await api.getMe();
                if (data.success && data.user) {
                    dispatch({ type: 'LOGIN', payload: data.user });

                    // Restore latest analysis (candidates only)
                    if (data.user.role !== 'recruiter') {
                        try {
                            const analysisData = await api.getLatestAnalysis();
                            if (analysisData.success && analysisData.analysis) {
                                dispatch({ type: 'RESTORE_ANALYSIS', payload: analysisData.analysis });
                            }
                        } catch { }

                        // Restore score history
                        try {
                            const historyData = await api.getScoreHistory();
                            if (historyData.success && historyData.history) {
                                dispatch({ type: 'SET_SCORE_HISTORY', payload: historyData.history });
                            }
                        } catch { }
                    }
                } else {
                    api.setToken(null);
                    dispatch({ type: 'AUTH_LOADING', payload: false });
                }
            } catch {
                api.setToken(null);
                dispatch({ type: 'AUTH_LOADING', payload: false });
            }
        };

        checkAuth();
    }, []);

    // Theme sync
    useEffect(() => {
        const saved = localStorage.getItem('gradlink_theme');
        if (saved) dispatch({ type: 'SET_THEME', payload: saved });
    }, []);

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', state.theme);
        localStorage.setItem('gradlink_theme', state.theme);
    }, [state.theme]);

    // Level calculation
    useEffect(() => {
        let level = 'Beginner';
        if (state.xp >= 500) level = 'Market-Competitive';
        else if (state.xp >= 300) level = 'Job-Ready';
        else if (state.xp >= 150) level = 'Intermediate';
        if (level !== state.level) {
            dispatch({ type: 'SET_LEVEL', payload: level });
        }
    }, [state.xp, state.level]);

    // Auto-dismiss toasts
    useEffect(() => {
        state.toasts.forEach(toast => {
            setTimeout(() => {
                dispatch({ type: 'REMOVE_TOAST', payload: toast.id });
            }, 4000);
        });
    }, [state.toasts]);

    const addToast = useCallback((message, type = 'info') => {
        dispatch({ type: 'ADD_TOAST', payload: { message, type } });
    }, []);

    // ===== API ACTION HELPERS =====

    const loginUser = useCallback(async (email, password) => {
        const data = await api.login(email, password);
        if (data.success && data.user) {
            dispatch({ type: 'LOGIN', payload: data.user });
            // Restore latest analysis
            try {
                const analysisData = await api.getLatestAnalysis();
                if (analysisData.success && analysisData.analysis) {
                    dispatch({ type: 'RESTORE_ANALYSIS', payload: analysisData.analysis });
                }
            } catch { }
        }
        return data;
    }, []);

    const registerUser = useCallback(async (name, email, password, role = 'user', companyName = '') => {
        const data = await api.register(name, email, password, role, companyName);
        // Do NOT dispatch LOGIN here — registration requires email verification first
        return data;
    }, []);

    const registerUserWithRecovery = useCallback(async (name, email, password, role = 'user', companyName = '', recoveryQuestions = []) => {
        const data = await api.register(name, email, password, role, companyName, recoveryQuestions);
        // Do NOT dispatch LOGIN here — registration requires email verification first
        return data;
    }, []);

    const verifyEmailCode = useCallback(async (email, code) => {
        const data = await api.verifyEmail(email, code);
        if (data.success && data.user) {
            dispatch({ type: 'LOGIN', payload: data.user });
        }
        return data;
    }, []);

    const completeSignup = useCallback(async (signupToken, recoveryQuestions) => {
        const data = await api.completeSignup(signupToken, recoveryQuestions);
        if (data.success && data.user) {
            dispatch({ type: 'LOGIN', payload: data.user });
        }
        return data;
    }, []);

    const loginWithGoogle = useCallback(async (credential, role = 'user') => {
        const data = await api.googleAuth(credential, role);
        if (data.success && data.user) {
            dispatch({ type: 'LOGIN', payload: data.user });
        }
        return data;
    }, []);

    const loginWithGoogleCode = useCallback(async (code, role = 'user') => {
        const data = await api.googleAuthCode(code, role);
        if (data.success && data.user) {
            dispatch({ type: 'LOGIN', payload: data.user });
        }
        return data;
    }, []);

    const logoutUser = useCallback(async () => {
        await api.logout();
        dispatch({ type: 'LOGOUT' });
    }, []);

    const selectCareerTrack = useCallback(async (trackId) => {
        dispatch({ type: 'SELECT_CAREER_TRACK', payload: trackId });
        try {
            await api.updateCareerTrack(trackId);
        } catch { }
    }, []);

    return (
        <AppContext.Provider value={{
            state, dispatch, addToast,
            CAREER_TRACKS, SUBSCRIPTION_TIERS,
            loginUser, registerUser, registerUserWithRecovery, verifyEmailCode, completeSignup, loginWithGoogle, loginWithGoogleCode, logoutUser, selectCareerTrack,
            api, // expose api client for direct use in pages
        }}>
            {children}
        </AppContext.Provider>
    );
}

export function useApp() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error('useApp must be inside AppProvider');
    return ctx;
}

export default AppContext;
