import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard, FileSearch, Target, BookOpen, FileText,
    TrendingUp, Settings, LogOut, Sun, Moon, ChevronLeft,
    ChevronRight, GraduationCap, Award, Zap,
    Map, Briefcase, Bot, Users
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import './DashboardLayout.css';

const navItems = [
    { path: '/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard', end: true },
    { path: '/dashboard/cv-analysis', icon: <FileSearch size={20} />, label: 'CV Analysis' },
    { path: '/dashboard/skill-gaps', icon: <Target size={20} />, label: 'Skill Gaps' },
    { path: '/dashboard/roadmap', icon: <Map size={20} />, label: 'Skill Roadmap' },
    { path: '/dashboard/learning', icon: <BookOpen size={20} />, label: 'Learning Paths' },
    { path: '/dashboard/cv-enhance', icon: <FileText size={20} />, label: 'Download / Enhance CV' },
    { path: '/dashboard/growth', icon: <TrendingUp size={20} />, label: 'Growth Tracking' },
    { path: '/dashboard/jobs', icon: <Briefcase size={20} />, label: 'Job Board' },
    { path: '/dashboard/inbox', icon: <Bot size={20} />, label: 'Recruiter Inbox' },
    { path: '/dashboard/community', icon: <Users size={20} />, label: 'Community' },
];

const LEVEL_COLORS = {
    'Beginner': '#94a3b8',
    'Intermediate': '#6366f1',
    'Job-Ready': '#10b981',
    'Market-Competitive': '#f59e0b',
};

export default function DashboardLayout() {
    const { state, dispatch, logoutUser, api } = useApp();
    const navigate = useNavigate();
    const collapsed = !state.sidebarOpen;

    const toggleTheme = async () => {
        const newTheme = state.theme === 'dark' ? 'light' : 'dark';
        dispatch({ type: 'SET_THEME', payload: newTheme });
        try { await api.updateTheme(newTheme); } catch { }
    };

    const handleLogout = async () => {
        await logoutUser();
        navigate('/');
    };

    return (
        <div className={`dashboard-layout ${collapsed ? 'collapsed' : ''}`}>
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="sidebar-logo">
                        <div className="logo-icon"><GraduationCap size={20} /></div>
                        {!collapsed && <span className="logo-text">GradLink</span>}
                    </div>
                    <button
                        className="btn btn-icon btn-ghost sidebar-toggle"
                        onClick={() => dispatch({ type: 'TOGGLE_SIDEBAR' })}
                    >
                        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                    </button>
                </div>

                {/* User Info */}
                {!collapsed && state.user && (
                    <div className="sidebar-user">
                        <div className="avatar">{state.user.name?.charAt(0)?.toUpperCase() || '?'}</div>
                        <div className="sidebar-user-info">
                            <span className="sidebar-user-name">{state.user.name}</span>
                            <span className="sidebar-user-level" style={{ color: LEVEL_COLORS[state.level] }}>
                                <Zap size={12} /> {state.level}
                            </span>
                        </div>
                    </div>
                )}

                {/* XP Bar */}
                {!collapsed && (
                    <div className="sidebar-xp">
                        <div className="sidebar-xp-header">
                            <span><Award size={12} /> XP</span>
                            <span>{state.xp}</span>
                        </div>
                        <div className="progress-bar" style={{ height: 4 }}>
                            <div className="progress-fill" style={{ width: `${Math.min(100, (state.xp % 150) / 150 * 100)}%` }} />
                        </div>
                    </div>
                )}

                <nav className="sidebar-nav">
                    {navItems.map(item => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.end}
                            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                        >
                            <span className="sidebar-link-icon">{item.icon}</span>
                            {!collapsed && <span className="sidebar-link-label">{item.label}</span>}
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <NavLink to="/dashboard/settings" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                        <span className="sidebar-link-icon"><Settings size={20} /></span>
                        {!collapsed && <span className="sidebar-link-label">Settings</span>}
                    </NavLink>
                    <button className="sidebar-link" onClick={toggleTheme}>
                        <span className="sidebar-link-icon">
                            <div className={`theme-toggle-animated ${state.theme}`}>
                                <div className="theme-toggle-stars">
                                    <div className="theme-toggle-star" />
                                    <div className="theme-toggle-star" />
                                    <div className="theme-toggle-star" />
                                </div>
                                <div className="theme-toggle-thumb">
                                    {state.theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                                </div>
                            </div>
                        </span>
                        {!collapsed && <span className="sidebar-link-label">
                            {state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                        </span>}
                    </button>
                    <button className="sidebar-link logout" onClick={handleLogout}>
                        <span className="sidebar-link-icon"><LogOut size={20} /></span>
                        {!collapsed && <span className="sidebar-link-label">Logout</span>}
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="dashboard-main">
                <div className="dashboard-topbar">
                    <div>
                        <strong>{state.user?.name || 'Candidate'}</strong>
                    </div>
                    <NotificationBell />
                </div>
                <div className="dashboard-content">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
