import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Inbox, Mail, MailOpen, Loader, Send, Building2, Briefcase } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import './DashboardPages.css';

export default function RecruiterInboxPage() {
    const { api, addToast } = useApp();
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState(null);
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);

    useEffect(() => {
        fetchThreads();
    }, []);

    const fetchThreads = async () => {
        try {
            const data = await api.getMyApplicationThreads();
            if (data.success) {
                setThreads(data.threads || []);
                if (data.threads?.length) {
                    setSelectedId((current) => current || data.threads[0]._id);
                }
            }
        } catch (err) {
            addToast(err.message || 'Failed to load inbox', 'error');
        } finally {
            setLoading(false);
        }
    };

    const selectedThread = useMemo(
        () => threads.find((thread) => thread._id === selectedId) || null,
        [threads, selectedId]
    );

    const handleSelectThread = async (thread) => {
        setSelectedId(thread._id);
        if (thread.unreadCount > 0) {
            try {
                await api.markCandidateThreadRead(thread._id);
                setThreads((prev) => prev.map((item) => (
                    item._id === thread._id
                        ? {
                            ...item,
                            unreadCount: 0,
                            messages: item.messages.map((msg) => msg.recipientRole === 'user' ? { ...msg, isRead: true } : msg),
                        }
                        : item
                )));
            } catch {
                // ignore background read failure
            }
        }
    };

    const handleSend = async () => {
        if (!selectedThread || !message.trim()) return;
        setSending(true);
        try {
            const data = await api.sendCandidateThreadMessage(selectedThread._id, message.trim());
            if (data.success) {
                setThreads((prev) => prev.map((thread) => thread._id === selectedThread._id ? { ...data.thread, unreadCount: 0 } : thread));
                setMessage('');
                addToast('Reply sent', 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to send reply', 'error');
        } finally {
            setSending(false);
        }
    };

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading your inbox...</p>
            </div>
        );
    }

    return (
        <div className="page-inbox">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Inbox</h1>
                    <p className="page-subtitle">Messages from recruiters about your job applications</p>
                </div>
            </motion.div>

            {threads.length === 0 ? (
                <div className="empty-state-card">
                    <div className="empty-state-icon"><Inbox size={40} /></div>
                    <h3>No Messages Yet</h3>
                    <p>Recruiter replies about your applications will appear here.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', gap: 'var(--space-5)', minHeight: 520 }}>
                    <div style={{ flex: '0 0 360px', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                        {threads.map((thread) => (
                            <button
                                key={thread._id}
                                className="settings-card"
                                style={{
                                    textAlign: 'left',
                                    borderColor: selectedId === thread._id ? 'var(--primary-500)' : 'var(--border-primary)',
                                    cursor: 'pointer',
                                }}
                                onClick={() => handleSelectThread(thread)}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                                    <strong>{thread.recruiter?.companyName || thread.recruiter?.name || 'Recruiter'}</strong>
                                    {thread.unreadCount > 0 && <span className="badge badge-primary">{thread.unreadCount}</span>}
                                </div>
                                <div style={{ fontSize: 'var(--text-sm)', marginTop: 6, color: 'var(--text-secondary)' }}>
                                    <Briefcase size={14} /> {thread.job?.title || 'Application thread'}
                                </div>
                                <div style={{ fontSize: 'var(--text-xs)', marginTop: 8, color: 'var(--text-tertiary)' }}>
                                    {thread.lastMessage?.body?.slice(0, 90) || 'No messages yet'}
                                </div>
                            </button>
                        ))}
                    </div>

                    <div className="settings-card" style={{ flex: 1 }}>
                        {selectedThread ? (
                            <>
                                <div className="settings-card-header">
                                    <Building2 size={20} />
                                    <h3>{selectedThread.recruiter?.companyName || selectedThread.recruiter?.name || 'Recruiter'}</h3>
                                </div>
                                <div className="settings-card-body" style={{ display: 'grid', gap: 16 }}>
                                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)' }}>
                                        <Briefcase size={14} /> {selectedThread.job?.title || 'Application'}
                                    </div>
                                    <div style={{ display: 'grid', gap: 12, maxHeight: 360, overflowY: 'auto' }}>
                                        {selectedThread.messages.map((threadMessage) => (
                                            <div
                                                key={threadMessage._id}
                                                style={{
                                                    padding: '12px 14px',
                                                    borderRadius: 'var(--radius-lg)',
                                                    background: threadMessage.senderRole === 'user' ? 'var(--primary-50)' : 'var(--surface-2)',
                                                    border: '1px solid var(--border-primary)',
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                                                    <strong>{threadMessage.senderRole === 'user' ? 'You' : (selectedThread.recruiter?.companyName || 'Recruiter')}</strong>
                                                    {threadMessage.isRead ? <MailOpen size={14} /> : <Mail size={14} />}
                                                </div>
                                                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{threadMessage.body}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <div style={{ display: 'flex', gap: 12 }}>
                                        <textarea
                                            className="input-field"
                                            rows={4}
                                            placeholder="Reply to this recruiter..."
                                            value={message}
                                            onChange={(e) => setMessage(e.target.value)}
                                        />
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                        <button className="btn btn-primary" onClick={handleSend} disabled={sending || !message.trim()}>
                                            {sending ? <Loader size={16} className="spin" /> : <><Send size={16} /> Send Reply</>}
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="settings-card-body">Select a thread to read messages.</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
