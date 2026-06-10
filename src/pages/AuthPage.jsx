import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Eye, EyeOff, Mail, Lock, User, ArrowRight, Loader, Building2, GraduationCap, ShieldQuestion, KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import './AuthPage.css';

const strongPasswordMessage = 'Password must contain at least 8 characters, a capital letter, a special symbol and a number';

export default function AuthPage() {
    const { state, loginUser, registerUserWithRecovery, verifyEmailCode, addToast, api, dispatch } = useApp();
    const navigate = useNavigate();
    const location = useLocation();
    const mode = new URLSearchParams(location.search).get('mode');
    const initialLogin = mode !== 'signup';

    const [isLogin, setIsLogin] = useState(initialLogin);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [role, setRole] = useState('user');
    const [step, setStep] = useState('form');
    const [otpEmail, setOtpEmail] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [recoveryOptions, setRecoveryOptions] = useState([]);
    const [forgotQuestions, setForgotQuestions] = useState([]);
    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        companyName: '',
    });
    const [forgotEmail, setForgotEmail] = useState('');
    const [forgotAnswers, setForgotAnswers] = useState({ answer1: '', answer2: '', answer3: '', newPassword: '' });
    const [skipRecoveryRedirect, setSkipRecoveryRedirect] = useState(false);
    // For existing users who need to set recovery questions after login
    const [setupRecovery, setSetupRecovery] = useState(false);
    const [setupForm, setSetupForm] = useState({
        q1: '', a1: '', q2: '', a2: '', q3: '', a3: '',
    });

    useEffect(() => {
        setIsLogin(initialLogin);
        setStep('form');
    }, [initialLogin]);

    // SILENT AUTH FIX: Only redirect authenticated users who are NOT on this page intentionally.
    // If user lands on /auth and is already authenticated, redirect them to their dashboard.
    // But do NOT auto-authenticate — the redirect only applies if they are ALREADY authenticated
    // (e.g., from a previous session with a valid token).
    useEffect(() => {
        if (state.isAuthenticated && step === 'form' && !setupRecovery) {
            if (skipRecoveryRedirect) return;
            // Check if user needs to set up recovery questions
            if (!state.user?.hasRecoveryQuestions && state.user?.role !== 'admin' && state.user?.role !== 'super_admin') {
                setSetupRecovery(true);
                return;
            }
            if (['admin', 'super_admin'].includes(state.user?.role)) navigate('/admin', { replace: true });
            else if (state.user?.role === 'recruiter') navigate('/recruiter', { replace: true });
            else if (!state.user?.onboardingComplete) navigate('/onboarding', { replace: true });
            else navigate('/dashboard', { replace: true });
        }
    }, [navigate, skipRecoveryRedirect, state.isAuthenticated, state.user, step, setupRecovery]);

    useEffect(() => {
        api.getRecoveryQuestionOptions()
            .then(data => {
                if (data.success) setRecoveryOptions(data.questions || []);
            })
            .catch(() => {
                setRecoveryOptions([
                    'What is your favorite color?',
                    'What was your first pet\'s name?',
                    'What city were you born in?',
                    'What is your mother\'s maiden name?',
                    'What was the name of your first school?',
                    'What is your favorite food?',
                    'What was your childhood nickname?',
                    'What is the name of the street you grew up on?',
                    'What was your first car?',
                    'What is your favorite movie?',
                ]);
            });
    }, [api]);

    const goAfterAuth = useCallback((user, isFreshGoogleUser = false) => {
        // Check if existing user needs recovery questions
        if (!user.hasRecoveryQuestions && user.role !== 'admin' && user.role !== 'super_admin') {
            if (isFreshGoogleUser) {
                setSkipRecoveryRedirect(true);
                if (user.role === 'recruiter') {
                    navigate('/recruiter');
                } else {
                    navigate('/onboarding');
                }
                return;
            }
            setSetupRecovery(true);
            return;
        }
        if (['admin', 'super_admin'].includes(user.role)) navigate('/admin');
        else if (user.role === 'recruiter') navigate('/recruiter');
        else if (!user.onboardingComplete) navigate('/onboarding');
        else navigate('/dashboard');
    }, [navigate]);

    // Run the OAuth callback handler exactly once per page load. Without this guard,
    // any later closure-identity change to the effect's deps re-runs the effect — at
    // which point the hash has already been wiped and we'd flash a misleading
    // "didn't complete" toast even though the user is signed in.
    const googleCallbackProcessed = useRef(false);

    useEffect(() => {
        if (googleCallbackProcessed.current) return;

        const params = new URLSearchParams(location.search);
        const googleStatus = params.get('google_auth');
        const googleError = params.get('google_error');
        const isFreshGoogleUser = params.get('isNewUser') === 'true';

        if (!googleStatus && !googleError) {
            return;
        }

        // Token is delivered via the URL fragment (#token=...) so it never hits server
        // logs / Referer. Fall back to the query string for older redirects.
        let googleToken = params.get('token');
        if (!googleToken && window.location.hash) {
            const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
            googleToken = hashParams.get('token');
        }

        // We have a callback to handle — make sure we don't re-enter.
        googleCallbackProcessed.current = true;

        // Strip BOTH the query string and the fragment so the token doesn't sit in history.
        window.history.replaceState({}, document.title, window.location.pathname);

        if (googleError) {
            addToast(googleError, 'error');
            setGoogleLoading(false);
            return;
        }

        if (googleStatus !== 'success' || !googleToken) {
            addToast('Google sign-in did not complete successfully.', 'error');
            setGoogleLoading(false);
            return;
        }

        let cancelled = false;
        setGoogleLoading(true);

        (async () => {
            try {
                api.setToken(googleToken);
                const data = await api.getMe();
                if (!data.success || !data.user) {
                    throw new Error('Google sign-in did not return a valid user session.');
                }

                if (cancelled) return;
                dispatch({ type: 'LOGIN', payload: data.user });
                addToast('Signed in with Google', 'success');
                goAfterAuth(data.user, isFreshGoogleUser);
            } catch (error) {
                api.setToken(null);
                if (!cancelled) {
                    addToast(error.message || 'Google sign-in failed', 'error');
                }
            } finally {
                if (!cancelled) {
                    setGoogleLoading(false);
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [addToast, api, dispatch, goAfterAuth, location.search]);

    const passwordStrong = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(form.password);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            if (isLogin) {
                const data = await loginUser(form.email, form.password);
                if (data.success && data.user) {
                    addToast('Welcome back!', 'success');
                    goAfterAuth(data.user);
                }
            } else {
                if (!form.name.trim()) throw new Error('Please enter your name');
                if (role === 'recruiter' && !form.companyName.trim()) throw new Error('Please enter your company name');
                if (!passwordStrong) throw new Error(strongPasswordMessage);
                const data = await registerUserWithRecovery(
                    form.name,
                    form.email,
                    form.password,
                    role,
                    form.companyName
                );

                if (data.success && data.requiresVerification) {
                    setOtpEmail(data.email || form.email);
                    setStep('verify');
                    addToast('Verification code sent to your email', 'success');
                }
            }
        } catch (error) {
            addToast(error.message || 'Authentication failed', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const data = await verifyEmailCode(otpEmail, otpCode);
            if (data.success && data.user) {
                addToast('Email verified successfully', 'success');
                goAfterAuth(data.user);
            }
        } catch (error) {
            addToast(error.message || 'Verification failed', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        setLoading(true);
        try {
            await api.resendOtp(otpEmail);
            addToast('New verification code sent', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to resend code', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotLookup = async () => {
        setLoading(true);
        try {
            const data = await api.getForgotPasswordQuestions(forgotEmail);
            if (data.success) {
                setForgotQuestions(data.questions || []);
                setStep('forgot-reset');
            }
        } catch (error) {
            addToast(error.message || 'Could not load recovery questions', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotReset = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const answers = forgotQuestions.map((q, i) => ({
                question: q,
                answer: forgotAnswers[`answer${i + 1}`] || '',
            }));
            await api.resetForgottenPassword(forgotEmail, answers, forgotAnswers.newPassword);
            addToast('Password reset successfully', 'success');
            setStep('form');
            setIsLogin(true);
            setForgotQuestions([]);
            setForgotAnswers({ answer1: '', answer2: '', answer3: '', newPassword: '' });
        } catch (error) {
            addToast(error.message || 'Failed to reset password', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleSetupRecovery = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const questions = [
                { question: setupForm.q1, answer: setupForm.a1 },
                { question: setupForm.q2, answer: setupForm.a2 },
                { question: setupForm.q3, answer: setupForm.a3 },
            ];
            const qs = new Set(questions.map(q => q.question));
            if (qs.size < 3 || questions.some(q => !q.question || !q.answer.trim())) {
                throw new Error('Please choose and answer 3 different security questions');
            }
            const data = await api.setupRecoveryQuestions(questions);
            if (data.success) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
                addToast('Security questions saved!', 'success');
                setSetupRecovery(false);
                // Now redirect to proper destination
                const user = data.user;
                if (['admin', 'super_admin'].includes(user.role)) navigate('/admin');
                else if (user.role === 'recruiter') navigate('/recruiter');
                else if (!user.onboardingComplete) navigate('/onboarding');
                else navigate('/dashboard');
            }
        } catch (error) {
            addToast(error.message || 'Failed to save questions', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        setGoogleLoading(true);
        window.location.assign(api.getGoogleAuthUrl(role));
    };

    // Recovery setup screen for existing users
    if (setupRecovery) {
        return (
            <div className="auth-page">
                <div className="auth-bg">
                    <div className="auth-glow auth-glow-1" />
                    <div className="auth-glow auth-glow-2" />
                    <div className="auth-grid" />
                </div>
                <motion.div className="auth-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
                    <div className="auth-logo">
                        <Sparkles size={26} />
                        <span>GradLink</span>
                    </div>
                    <div className="auth-header">
                        <h2 className="auth-title">Set Up Security Questions</h2>
                        <p className="auth-subtitle">For your account security, please choose and answer 3 recovery questions. This is required before continuing.</p>
                    </div>
                    <form onSubmit={handleSetupRecovery} className="auth-form">
                        <div style={{ display: 'grid', gap: 12, padding: 16, borderRadius: 18, border: '1px solid var(--border-light)', background: 'rgba(255,255,255,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                                <ShieldQuestion size={18} />
                                <span>Recovery Questions</span>
                            </div>
                            {[1, 2, 3].map(n => (
                                <div key={n}>
                                    <div className="input-group">
                                        <select className="input-field" value={setupForm[`q${n}`]} onChange={e => setSetupForm({ ...setupForm, [`q${n}`]: e.target.value })}>
                                            <option value="">Question {n}</option>
                                            {recoveryOptions.map(q => <option key={q} value={q}>{q}</option>)}
                                        </select>
                                    </div>
                                    <div className="input-group" style={{ marginTop: 6 }}>
                                        <ShieldQuestion size={18} className="input-icon" />
                                        <input className="input-field" placeholder={`Answer ${n}`} value={setupForm[`a${n}`]} onChange={e => setSetupForm({ ...setupForm, [`a${n}`]: e.target.value })} />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? <><Loader size={18} className="spin" /> Saving...</> : <>Save & Continue <ArrowRight size={18} /></>}
                        </button>
                    </form>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="auth-page">
            <div className="auth-bg">
                <div className="auth-glow auth-glow-1" />
                <div className="auth-glow auth-glow-2" />
                <div className="auth-grid" />
            </div>

            <motion.div className="auth-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
                <div className="auth-logo" onClick={() => navigate('/')}>
                    <Sparkles size={26} />
                    <span>GradLink</span>
                </div>

                <div className="auth-header">
                    <h2 className="auth-title">
                        {step === 'verify' ? 'Verify Your Email' : step === 'forgot-reset' ? 'Reset Password' : isLogin ? 'Welcome Back' : 'Create Account'}
                    </h2>
                    <p className="auth-subtitle">
                        {step === 'verify'
                            ? `Enter the 6-digit code sent to ${otpEmail}`
                            : step === 'forgot-reset'
                                ? 'Answer your recovery questions and choose a new password'
                                : isLogin
                                    ? 'Sign in to your dashboard'
                                    : 'Start your journey on GradLink'}
                    </p>
                </div>

                {step === 'form' && !isLogin && (
                    <div className="role-selector">
                        <button type="button" className={`role-option ${role === 'user' ? 'active' : ''}`} onClick={() => setRole('user')}>
                            <div className="role-option-icon candidate-icon"><GraduationCap size={22} /></div>
                            <span className="role-option-label">Candidate</span>
                            <span className="role-option-desc">Find jobs and grow your career</span>
                        </button>
                        <button type="button" className={`role-option ${role === 'recruiter' ? 'active' : ''}`} onClick={() => setRole('recruiter')}>
                            <div className="role-option-icon recruiter-icon"><Building2 size={22} /></div>
                            <span className="role-option-label">Recruiter</span>
                            <span className="role-option-desc">Post jobs and find talent</span>
                        </button>
                    </div>
                )}

                {step === 'form' && (
                    <form onSubmit={handleSubmit} className="auth-form">
                        {!isLogin && (
                            <div className="input-group">
                                <User size={18} className="input-icon" />
                                <input className="input-field" placeholder="Full Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                            </div>
                        )}

                        {!isLogin && role === 'recruiter' && (
                            <div className="input-group">
                                <Building2 size={18} className="input-icon" />
                                <input className="input-field" placeholder="Company Name" value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} />
                            </div>
                        )}

                        <div className="input-group">
                            <Mail size={18} className="input-icon" />
                            <input className="input-field" type="email" placeholder="Email Address" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
                        </div>

                        <div className="input-group">
                            <Lock size={18} className="input-icon" />
                            <input className="input-field" type={showPassword ? 'text' : 'password'} placeholder="Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
                            <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>

                        {!isLogin && (
                            <>
                                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: -4 }}>
                                    {passwordStrong ? 'Strong password looks good.' : strongPasswordMessage}
                                </div>
                            </>
                        )}

                        {isLogin && (
                            <button type="button" className="auth-toggle-btn" style={{ textAlign: 'left', marginTop: -8 }} onClick={() => { setStep('forgot-email'); setForgotEmail(form.email); }}>
                                Forgot password?
                            </button>
                        )}

                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? <><Loader size={18} className="spin" /> Please wait...</> : <>{isLogin ? 'Sign In' : 'Create Account'} <ArrowRight size={18} /></>}
                        </button>
                    </form>
                )}

                {step === 'verify' && (
                    <form onSubmit={handleVerify} className="auth-form">
                        <div className="input-group">
                            <KeyRound size={18} className="input-icon" />
                            <input className="input-field" placeholder="6-digit verification code" value={otpCode} onChange={e => setOtpCode(e.target.value)} maxLength={6} />
                        </div>
                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? <><Loader size={18} className="spin" /> Verifying...</> : <>Verify Email <ArrowRight size={18} /></>}
                        </button>
                        <button type="button" className="btn btn-secondary btn-lg auth-social" onClick={handleResendOtp} disabled={loading}>
                            Resend Code
                        </button>
                        <button type="button" className="btn btn-secondary btn-lg auth-social" onClick={() => setStep('form')}>
                            Back
                        </button>
                    </form>
                )}

                {step === 'forgot-email' && (
                    <div className="auth-form">
                        <div className="input-group">
                            <Mail size={18} className="input-icon" />
                            <input className="input-field" type="email" placeholder="Email Address" value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} />
                        </div>
                        <button type="button" className="btn btn-primary btn-lg auth-submit" disabled={loading} onClick={handleForgotLookup}>
                            {loading ? <><Loader size={18} className="spin" /> Loading...</> : <>Load Questions <ArrowRight size={18} /></>}
                        </button>
                        <button type="button" className="btn btn-secondary btn-lg auth-social" onClick={() => setStep('form')}>
                            Back to sign in
                        </button>
                    </div>
                )}

                {step === 'forgot-reset' && (
                    <form onSubmit={handleForgotReset} className="auth-form">
                        {forgotQuestions.map((q, i) => (
                            <div key={i}>
                                <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{q}</div>
                                <div className="input-group">
                                    <ShieldQuestion size={18} className="input-icon" />
                                    <input className="input-field" placeholder={`Answer ${i + 1}`} value={forgotAnswers[`answer${i + 1}`] || ''} onChange={e => setForgotAnswers({ ...forgotAnswers, [`answer${i + 1}`]: e.target.value })} />
                                </div>
                            </div>
                        ))}
                        <div className="input-group">
                            <Lock size={18} className="input-icon" />
                            <input className="input-field" type="password" placeholder="New password" value={forgotAnswers.newPassword} onChange={e => setForgotAnswers({ ...forgotAnswers, newPassword: e.target.value })} />
                        </div>
                        <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
                            {loading ? <><Loader size={18} className="spin" /> Saving...</> : <>Reset Password <ArrowRight size={18} /></>}
                        </button>
                    </form>
                )}

                {step === 'form' && (
                    <>
                        <div className="auth-divider"><span>or</span></div>
                        <button type="button" className="btn btn-secondary btn-lg auth-social" onClick={handleGoogle} disabled={googleLoading}>
                            {googleLoading ? <><Loader size={18} className="spin" /> Opening Google...</> : (
                                <>
                                    <svg width="18" height="18" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                                    {isLogin ? 'Continue with Google' : 'Sign up with Google'}
                                </>
                            )}
                        </button>
                    </>
                )}

                {step === 'form' && (
                    <p className="auth-toggle">
                        {isLogin ? "Don't have an account?" : 'Already have an account?'}
                        <button
                            onClick={() => {
                                const nextLogin = !isLogin;
                                setIsLogin(nextLogin);
                                setStep('form');
                                setRole('user');
                                navigate(`/auth?mode=${nextLogin ? 'login' : 'signup'}`);
                            }}
                            className="auth-toggle-btn"
                        >
                            {isLogin ? 'Sign Up' : 'Sign In'}
                        </button>
                    </p>
                )}
            </motion.div>
        </div>
    );
}
