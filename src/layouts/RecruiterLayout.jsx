import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard, Briefcase, Users, PlusCircle,
    LogOut, Sun, Moon, ChevronLeft, ChevronRight,
    Building2, Settings
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import './DashboardLayout.css';

const recruiterNavItems = [
    { path: '/recruiter', icon: <LayoutDashboard size={20} />, label: 'Dashboard', end: true },
    { path: '/recruiter/post-job', icon: <PlusCircle size={20} />, label: 'Post Job' },
    { path: '/recruiter/my-jobs', icon: <Briefcase size={20} />, label: 'My Jobs' },
    { path: '/recruiter/inbox', icon: <Users size={20} />, label: 'Inbox' },
    { path: '/recruiter/community', icon: <Users size={20} />, label: 'Community' },
];

export default function RecruiterLayout() {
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
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="sidebar-logo">
                        <div className="logo-icon"><Building2 size={20} /></div>
                        {!collapsed && <span className="logo-text">GradLink</span>}
                    </div>
                    <button
                        className="btn btn-icon btn-ghost sidebar-toggle"
                        onClick={() => dispatch({ type: 'TOGGLE_SIDEBAR' })}
                    >
                        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                    </button>
                </div>

                {!collapsed && state.user && (
                    <div className="sidebar-user">
                        <div className="avatar recruiter-avatar">
                            {state.user.name?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <div className="sidebar-user-info">
                            <span className="sidebar-user-name">{state.user.name}</span>
                            <span className="sidebar-user-level" style={{ color: '#6366f1' }}>
                                <Building2 size={12} /> Recruiter
                            </span>
                        </div>
                    </div>
                )}

                {!collapsed && state.user?.companyName && (
                    <div className="sidebar-xp">
                        <div className="sidebar-xp-header">
                            <span><Building2 size={12} /> Company</span>
                        </div>
                        <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, marginTop: 4 }}>
                            {state.user.companyName}
                        </div>
                    </div>
                )}

                <nav className="sidebar-nav">
                    {recruiterNavItems.map(item => (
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
                    <NavLink to="/recruiter/settings" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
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

            <main className="dashboard-main">
                <div className="dashboard-topbar">
                    <div>
                        <strong>{state.user?.companyName || state.user?.name || 'Recruiter'}</strong>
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
