import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowRight, Brain, Target, TrendingUp, FileText,
    BarChart3, GraduationCap, Shield, Zap, Star,
    Check, ChevronRight, Sparkles, BookOpen, Award,
    Sun, Moon, Menu, X
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useState } from 'react';
import './LandingPage.css';

const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: (i = 0) => ({
        opacity: 1, y: 0,
        transition: { delay: i * 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }
    })
};

const stagger = {
    visible: { transition: { staggerChildren: 0.1 } }
};

export default function LandingPage() {
    const navigate = useNavigate();
    const { state, dispatch } = useApp();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const toggleTheme = () => {
        dispatch({ type: 'SET_THEME', payload: state.theme === 'dark' ? 'light' : 'dark' });
    };

    const features = [
        { icon: <Brain size={28} />, title: 'AI CV Analysis', desc: 'Deep semantic evaluation of your CV with career readiness scoring, skill matching, and market competitiveness analysis.' },
        { icon: <Target size={28} />, title: 'Skill Gap Intelligence', desc: 'Identify critical missing skills, improvement areas, and competitive advantages with visual breakdowns.' },
        { icon: <BookOpen size={28} />, title: 'Smart Learning Paths', desc: 'AI-curated course recommendations ranked by career impact, relevance, and gap severity.' },
        { icon: <FileText size={28} />, title: 'CV Enhancement Engine', desc: 'Professional CV rewriting with ATS optimization, strategic keywords, and impact-focused language.' },
        { icon: <TrendingUp size={28} />, title: 'Growth Tracking', desc: 'Monitor your career progress over time with historical analysis and improvement metrics.' },
        { icon: <Sparkles size={28} />, title: 'AI Career Advisor', desc: 'Chat with your AI advisor for personalized career guidance, score explanations, and next steps.' },
    ];

    const steps = [
        { num: '01', title: 'Create Account', desc: 'Sign up and select your target career path' },
        { num: '02', title: 'Upload Your CV', desc: 'Upload your resume in PDF, DOCX, or TXT format' },
        { num: '03', title: 'AI Analysis', desc: 'Get deep insights into your career readiness' },
        { num: '04', title: 'Grow & Improve', desc: 'Follow personalized learning paths and track progress' },
    ];

    const testimonials = [
        { name: 'Sarah K.', role: 'Frontend Developer', avatar: 'SK', text: 'GradLink helped me identify exactly what skills I needed. I went from 45% to 82% career readiness in 3 months!', rating: 5 },
        { name: 'Ahmed M.', role: 'Data Analyst', avatar: 'AM', text: 'The AI CV enhancement was a game-changer. I started getting callbacks within a week of using my enhanced resume.', rating: 5 },
        { name: 'Lisa C.', role: 'Full Stack Developer', avatar: 'LC', text: 'Best career platform I\'ve used. The skill gap analysis and learning paths are incredibly accurate and useful.', rating: 5 },
    ];

    const pricingTiers = [
        {
            name: 'Starter', price: 'Free', period: 'forever',
            features: ['Basic CV Analysis', '1 Career Track', 'Skill Gap Overview', 'Career Readiness Score', 'Community Access'],
            cta: 'Get Started Free', popular: false
        },
        {
            name: 'Professional', price: '$19', period: '/month',
            features: ['Detailed AI Analysis', 'All Career Tracks', 'Skill Gap Intelligence', 'Learning Paths', 'CV Enhancement', 'Growth Tracking', 'Priority Support'],
            cta: 'Start Pro Trial', popular: true
        },
        {
            name: 'Premium', price: '$39', period: '/month',
            features: ['Unlimited AI Optimization', 'Career Tracking Insights', 'AI Career Advisor Chat', 'Custom Career Paths', 'Performance Reports', 'Admin Dashboard', 'Dedicated Support', 'API Access'],
            cta: 'Go Premium', popular: false
        },
    ];

    return (
        <div className="landing">
            {/* Navigation */}
            <nav className="landing-nav">
                <div className="container landing-nav-inner">
                    <div className="landing-logo" onClick={() => navigate('/')}>
                        <div className="logo-icon">
                            <GraduationCap size={24} />
                        </div>
                        <span className="logo-text">GradLink</span>
                    </div>

                    <div className={`landing-nav-links ${mobileMenuOpen ? 'open' : ''}`}>
                        <a href="#features">Features</a>
                        <a href="#how-it-works">How It Works</a>
                        <a href="#pricing">Pricing</a>
                        <a href="#testimonials">Testimonials</a>
                    </div>

                    <div className="landing-nav-actions">
                        <button className="btn btn-icon btn-ghost" onClick={toggleTheme} aria-label="Toggle theme">
                            {state.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                        </button>
                        <button className="btn btn-ghost" onClick={() => navigate('/auth')}>Sign In</button>
                        <button className="btn btn-primary" onClick={() => navigate('/auth')}>
                            Get Started <ArrowRight size={16} />
                        </button>
                        <button className="btn btn-icon btn-ghost mobile-menu-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero-section">
                <div className="hero-bg">
                    <div className="hero-grid" />
                    <div className="hero-glow hero-glow-1" />
                    <div className="hero-glow hero-glow-2" />
                    <div className="hero-particles">
                        {[...Array(20)].map((_, i) => (
                            <div key={i} className="particle" style={{
                                left: `${Math.random() * 100}%`,
                                top: `${Math.random() * 100}%`,
                                animationDelay: `${Math.random() * 5}s`,
                                animationDuration: `${3 + Math.random() * 4}s`,
                            }} />
                        ))}
                    </div>
                </div>

                <div className="container hero-content">
                    <motion.div
                        className="hero-badge"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.5 }}
                    >
                        <Sparkles size={14} />
                        <span>AI-Powered Career Growth Platform</span>
                    </motion.div>

                    <motion.h1
                        className="hero-title"
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.1 }}
                    >
                        Your Career,{' '}
                        <span className="text-gradient">Supercharged</span>
                        <br />by Artificial Intelligence
                    </motion.h1>

                    <motion.p
                        className="hero-subtitle"
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: 0.3 }}
                    >
                        Evaluate your career readiness, identify skill gaps, enhance your CV,
                        and track your growth — all powered by advanced AI.
                    </motion.p>

                    <motion.div
                        className="hero-actions"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.5 }}
                    >
                        <button className="btn btn-primary btn-lg hero-cta" onClick={() => navigate('/auth')}>
                            Start Free Analysis
                            <ArrowRight size={20} />
                        </button>
                        <button className="btn btn-secondary btn-lg" onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>
                            See How It Works
                        </button>
                    </motion.div>

                    <motion.div
                        className="hero-stats"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.7 }}
                    >
                        <div className="hero-stat">
                            <span className="hero-stat-value">50K+</span>
                            <span className="hero-stat-label">CVs Analyzed</span>
                        </div>
                        <div className="hero-stat-divider" />
                        <div className="hero-stat">
                            <span className="hero-stat-value">94%</span>
                            <span className="hero-stat-label">Success Rate</span>
                        </div>
                        <div className="hero-stat-divider" />
                        <div className="hero-stat">
                            <span className="hero-stat-value">8+</span>
                            <span className="hero-stat-label">Career Tracks</span>
                        </div>
                    </motion.div>
                </div>

                <div className="hero-visual-float">
                    <motion.div
                        className="float-card float-card-1"
                        initial={{ opacity: 0, x: -30 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, delay: 0.9 }}
                    >
                        <div className="float-card-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
                            <TrendingUp size={20} />
                        </div>
                        <div>
                            <div className="float-card-label">Career Score</div>
                            <div className="float-card-value">+27% ↑</div>
                        </div>
                    </motion.div>

                    <motion.div
                        className="float-card float-card-2"
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, delay: 1.1 }}
                    >
                        <div className="float-card-icon" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1' }}>
                            <Award size={20} />
                        </div>
                        <div>
                            <div className="float-card-label">Skills Gained</div>
                            <div className="float-card-value">12 New</div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Features Section */}
            <section className="section features-section" id="features">
                <div className="container">
                    <motion.div className="section-header" variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                        <motion.span className="section-label" variants={fadeUp}>
                            <Zap size={14} /> Core Features
                        </motion.span>
                        <motion.h2 className="section-title" variants={fadeUp}>
                            Everything You Need to <span className="text-gradient">Accelerate</span> Your Career
                        </motion.h2>
                        <motion.p className="section-desc" variants={fadeUp}>
                            A comprehensive AI-powered toolkit designed to evaluate, guide, and grow your professional profile.
                        </motion.p>
                    </motion.div>

                    <motion.div
                        className="features-grid"
                        variants={stagger}
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                    >
                        {features.map((f, i) => (
                            <motion.div key={i} className="feature-card" variants={fadeUp} custom={i}>
                                <div className="feature-icon">{f.icon}</div>
                                <h3 className="feature-title">{f.title}</h3>
                                <p className="feature-desc">{f.desc}</p>
                                <div className="feature-link">
                                    Learn more <ChevronRight size={14} />
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* How It Works */}
            <section className="section how-section" id="how-it-works">
                <div className="container">
                    <motion.div className="section-header" initial="hidden" whileInView="visible" variants={stagger} viewport={{ once: true }}>
                        <motion.span className="section-label" variants={fadeUp}>
                            <Target size={14} /> How It Works
                        </motion.span>
                        <motion.h2 className="section-title" variants={fadeUp}>
                            Four Steps to <span className="text-gradient">Career Growth</span>
                        </motion.h2>
                    </motion.div>

                    <motion.div
                        className="steps-grid"
                        initial="hidden"
                        whileInView="visible"
                        variants={stagger}
                        viewport={{ once: true }}
                    >
                        {steps.map((step, i) => (
                            <motion.div key={i} className="step-card" variants={fadeUp} custom={i}>
                                <div className="step-num">{step.num}</div>
                                <h3 className="step-title">{step.title}</h3>
                                <p className="step-desc">{step.desc}</p>
                                {i < steps.length - 1 && <div className="step-connector" />}
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* Vision Section */}
            <section className="section vision-section">
                <div className="container">
                    <motion.div
                        className="vision-card"
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.8 }}
                    >
                        <div className="vision-content">
                            <span className="section-label"><GraduationCap size={14} /> Our Vision</span>
                            <h2 className="vision-title">
                                Not Just Another ATS. <br />
                                <span className="text-gradient">Your Lifelong Career Companion.</span>
                            </h2>
                            <p className="vision-desc">
                                GradLink is designed to evolve with you. From your first resume to your dream job,
                                our AI continuously evaluates, guides, and tracks your career progression.
                                We believe every graduate deserves access to world-class career intelligence.
                            </p>
                            <div className="vision-features">
                                <div className="vision-feat"><Check size={16} /> Continuous Improvement Tracking</div>
                                <div className="vision-feat"><Check size={16} /> AI-Powered Personalization</div>
                                <div className="vision-feat"><Check size={16} /> Industry-Aligned Benchmarks</div>
                                <div className="vision-feat"><Check size={16} /> Real-Time Career Insights</div>
                            </div>
                            <button className="btn btn-primary btn-lg" onClick={() => navigate('/auth')}>
                                Begin Your Journey <ArrowRight size={18} />
                            </button>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Pricing Section */}
            <section className="section pricing-section" id="pricing">
                <div className="container">
                    <motion.div className="section-header" initial="hidden" whileInView="visible" variants={stagger} viewport={{ once: true }}>
                        <motion.span className="section-label" variants={fadeUp}>
                            <Shield size={14} /> Pricing
                        </motion.span>
                        <motion.h2 className="section-title" variants={fadeUp}>
                            Choose Your <span className="text-gradient">Growth Plan</span>
                        </motion.h2>
                        <motion.p className="section-desc" variants={fadeUp}>
                            Start free, upgrade when you're ready. Every plan includes AI-powered career analysis.
                        </motion.p>
                    </motion.div>

                    <motion.div
                        className="pricing-grid"
                        initial="hidden"
                        whileInView="visible"
                        variants={stagger}
                        viewport={{ once: true }}
                    >
                        {pricingTiers.map((tier, i) => (
                            <motion.div
                                key={i}
                                className={`pricing-card ${tier.popular ? 'popular' : ''}`}
                                variants={fadeUp}
                                custom={i}
                            >
                                {tier.popular && <div className="popular-badge">Most Popular</div>}
                                <h3 className="pricing-name">{tier.name}</h3>
                                <div className="pricing-price">
                                    <span className="price-value">{tier.price}</span>
                                    <span className="price-period">{tier.period}</span>
                                </div>
                                <ul className="pricing-features">
                                    {tier.features.map((f, j) => (
                                        <li key={j}><Check size={16} /> {f}</li>
                                    ))}
                                </ul>
                                <button
                                    className={`btn ${tier.popular ? 'btn-primary' : 'btn-secondary'} btn-lg pricing-cta`}
                                    onClick={() => navigate('/auth')}
                                >
                                    {tier.cta}
                                </button>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* Testimonials */}
            <section className="section testimonials-section" id="testimonials">
                <div className="container">
                    <motion.div className="section-header" initial="hidden" whileInView="visible" variants={stagger} viewport={{ once: true }}>
                        <motion.span className="section-label" variants={fadeUp}>
                            <Star size={14} /> Testimonials
                        </motion.span>
                        <motion.h2 className="section-title" variants={fadeUp}>
                            Loved by <span className="text-gradient">Thousands</span> of Professionals
                        </motion.h2>
                    </motion.div>

                    <motion.div
                        className="testimonials-grid"
                        initial="hidden"
                        whileInView="visible"
                        variants={stagger}
                        viewport={{ once: true }}
                    >
                        {testimonials.map((t, i) => (
                            <motion.div key={i} className="testimonial-card" variants={fadeUp} custom={i}>
                                <div className="testimonial-stars">
                                    {[...Array(t.rating)].map((_, j) => (
                                        <Star key={j} size={16} fill="currentColor" />
                                    ))}
                                </div>
                                <p className="testimonial-text">"{t.text}"</p>
                                <div className="testimonial-author">
                                    <div className="avatar">{t.avatar}</div>
                                    <div>
                                        <div className="testimonial-name">{t.name}</div>
                                        <div className="testimonial-role">{t.role}</div>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="section cta-section">
                <div className="container">
                    <motion.div
                        className="cta-card"
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                    >
                        <h2 className="cta-title">
                            Ready to <span className="text-gradient">Transform</span> Your Career?
                        </h2>
                        <p className="cta-desc">
                            Join thousands of graduates who are using AI to accelerate their career growth.
                            Start your free analysis today.
                        </p>
                        <button className="btn btn-primary btn-lg" onClick={() => navigate('/auth')}>
                            Get Started Free <ArrowRight size={20} />
                        </button>
                    </motion.div>
                </div>
            </section>

            {/* Footer */}
            <footer className="landing-footer">
                <div className="container footer-inner">
                    <div className="footer-brand">
                        <div className="landing-logo">
                            <div className="logo-icon"><GraduationCap size={20} /></div>
                            <span className="logo-text">GradLink</span>
                        </div>
                        <p className="footer-tagline">AI-powered career growth for the next generation of professionals.</p>
                    </div>
                    <div className="footer-links">
                        <div className="footer-col">
                            <h4>Product</h4>
                            <a href="#features">Features</a>
                            <a href="#pricing">Pricing</a>
                            <a href="#how-it-works">How It Works</a>
                        </div>
                        <div className="footer-col">
                            <h4>Company</h4>
                            <a href="#">About</a>
                            <a href="#">Careers</a>
                            <a href="#">Blog</a>
                        </div>
                        <div className="footer-col">
                            <h4>Support</h4>
                            <a href="#">Help Center</a>
                            <a href="#">Privacy</a>
                            <a href="#">Terms</a>
                        </div>
                    </div>
                    <div className="footer-bottom">
                        <p>© 2026 GradLink. All rights reserved.</p>
                    </div>
                </div>
            </footer>
        </div>
    );
}
