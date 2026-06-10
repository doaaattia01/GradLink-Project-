import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import {
    LayoutDashboard, Users, Briefcase, Target, Mic,
    BarChart3, FileText, Bell, ScrollText, Settings,
    LogOut, Menu, X, Shield, ChevronRight
} from 'lucide-react';
import './AdminLayout.css';
import { useState } from 'react';

const NAV_ITEMS = [
    { path: '/admin', icon: LayoutDashboard, label: 'Overview', end: true },
    { path: '/admin/users', icon: Users, label: 'Users' },
    { path: '/admin/jobs', icon: Briefcase, label: 'Jobs' },
    { path: '/admin/matching', icon: Target, label: 'Matching' },
    { path: '/admin/interviews', icon: Mic, label: 'Interviews' },
    { path: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
    { path: '/admin/content', icon: FileText, label: 'Content' },
    { path: '/admin/notifications', icon: Bell, label: 'Notifications' },
    { path: '/admin/logs', icon: ScrollText, label: 'Audit Logs' },
    { path: '/admin/settings', icon: Settings, label: 'Settings' },
];

export default function AdminLayout() {
    const { state, logoutUser } = useApp();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileOpen, setMobileOpen] = useState(false);

    const handleLogout = async () => {
        await logoutUser();
        navigate('/');
    };

    return (
        <div className="admin-layout" data-sidebar={sidebarOpen ? 'expanded' : 'collapsed'}>
            {/* Mobile overlay */}
            {mobileOpen && <div className="admin-overlay" onClick={() => setMobileOpen(false)} />}

            {/* Sidebar */}
            <aside className={`admin-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
                <div className="admin-sidebar-header">
                    <div className="admin-logo">
                        <Shield size={24} className="admin-logo-icon" />
                        {sidebarOpen && <span className="admin-logo-text">GradLink <span className="admin-badge">Admin</span></span>}
                    </div>
                    <button
                        className="sidebar-toggle desktop-only"
                        onClick={() => setSidebarOpen(!sidebarOpen)}
                        title={sidebarOpen ? 'Collapse' : 'Expand'}
                    >
                        <ChevronRight size={18} style={{ transform: sidebarOpen ? 'rotate(180deg)' : 'none' }} />
                    </button>
                    <button className="sidebar-toggle mobile-only" onClick={() => setMobileOpen(false)}>
                        <X size={18} />
                    </button>
                </div>

                <nav className="admin-nav">
                    {NAV_ITEMS.map(item => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.end}
                            className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
                            onClick={() => setMobileOpen(false)}
                            title={item.label}
                        >
                            <item.icon size={20} />
                            {sidebarOpen && <span>{item.label}</span>}
                        </NavLink>
                    ))}
                </nav>

                <div className="admin-sidebar-footer">
                    <button className="admin-nav-item logout-btn" onClick={handleLogout} title="Logout">
                        <LogOut size={20} />
                        {sidebarOpen && <span>Logout</span>}
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <div className="admin-main">
                {/* Top bar */}
                <header className="admin-topbar">
                    <button className="mobile-menu-btn" onClick={() => setMobileOpen(true)}>
                        <Menu size={22} />
                    </button>
                    <div className="admin-topbar-left">
                        <h2 className="admin-page-title" id="admin-page-title"></h2>
                    </div>
                    <div className="admin-topbar-right">
                        <div className="admin-user-info">
                            <div className="admin-user-avatar">
                                {state.user?.name?.charAt(0)?.toUpperCase() || 'A'}
                            </div>
                            <div className="admin-user-details">
                                <span className="admin-user-name">{state.user?.name || 'Admin'}</span>
                                <span className="admin-user-role">{state.user?.role === 'super_admin' ? 'Super Admin' : 'Admin'}</span>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Page content */}
                <main className="admin-content">
                    <Outlet />
                </main>

                {/* Footer */}
                <footer className="admin-footer">
                    <span>GradLink Admin v1.0</span>
                    <span>·</span>
                    <span>{new Date().toLocaleDateString()}</span>
                </footer>
            </div>
        </div>
    );
}
