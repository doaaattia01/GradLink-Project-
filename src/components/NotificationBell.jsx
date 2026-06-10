import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';

export default function NotificationBell() {
    const { api, addToast } = useApp();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const containerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const loadNotifications = async () => {
            try {
                const data = await api.getNotifications();
                if (data.success) {
                    setNotifications(data.notifications || []);
                    setUnreadCount(data.unreadCount || 0);
                }
            } catch {
                // Keep bell quiet if notifications are unavailable.
            }
        };

        loadNotifications();
    }, [api]);

    const handleNotificationClick = async (notification) => {
        try {
            if (!notification.isRead) {
                await api.markNotificationRead(notification._id);
                setNotifications((prev) => prev.map((item) => (
                    item._id === notification._id ? { ...item, isRead: true } : item
                )));
                setUnreadCount((prev) => Math.max(0, prev - 1));
            }
        } catch (error) {
            addToast(error.message || 'Failed to update notification', 'error');
        }

        setOpen(false);
        if (notification.actionUrl) {
            navigate(notification.actionUrl);
        }
    };

    return (
        <div ref={containerRef} style={{ position: 'relative' }}>
            <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setOpen((value) => !value)}
                style={{ position: 'relative' }}
            >
                <Bell size={18} />
                {unreadCount > 0 && (
                    <span style={{
                        position: 'absolute',
                        top: -4,
                        right: -2,
                        minWidth: 18,
                        height: 18,
                        borderRadius: 999,
                        background: 'var(--primary-500)',
                        color: '#fff',
                        fontSize: 11,
                        display: 'grid',
                        placeItems: 'center',
                        padding: '0 5px',
                        fontWeight: 700,
                    }}>
                        {unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    right: 0,
                    width: 340,
                    maxWidth: '80vw',
                    background: 'var(--surface-1)',
                    border: '1px solid var(--border-primary)',
                    borderRadius: 'var(--radius-xl)',
                    boxShadow: 'var(--shadow-lg)',
                    padding: 'var(--space-3)',
                    zIndex: 50,
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
                        <strong>Notifications</strong>
                        <span style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>{unreadCount} unread</span>
                    </div>

                    {notifications.length === 0 ? (
                        <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)', padding: 'var(--space-4) 0' }}>
                            No notifications yet.
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
                            {notifications.slice(0, 8).map((notification) => (
                                <button
                                    key={notification._id}
                                    type="button"
                                    onClick={() => handleNotificationClick(notification)}
                                    style={{
                                        textAlign: 'left',
                                        background: notification.isRead ? 'var(--surface-1)' : 'var(--surface-2)',
                                        border: '1px solid var(--border-primary)',
                                        borderRadius: 'var(--radius-lg)',
                                        padding: 'var(--space-3)',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-2)', marginBottom: 6 }}>
                                        <strong style={{ fontSize: 'var(--text-sm)' }}>{notification.title}</strong>
                                        {!notification.isRead && (
                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--primary-500)', flexShrink: 0, marginTop: 5 }} />
                                        )}
                                    </div>
                                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                                        {notification.message}
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
