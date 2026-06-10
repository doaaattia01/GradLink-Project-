import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Inbox, Loader, Send, Mail, MailOpen, User, Briefcase, CheckCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';
import './RecruiterPages.css';

export default function RecruiterInboxPage() {
    const { api, addToast } = useApp();
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState(null);
    const [reply, setReply] = useState('');
    const [sending, setSending] = useState(false);

    useEffect(() => {
        fetchThreads();
    }, []);

    const fetchThreads = async () => {
        try {
            const data = await api.getRecruiterApplicationsInbox();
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

    const handleOpenThread = async (thread) => {
        setSelectedId(thread._id);
        if (thread.unreadCount > 0) {
            try {
                await api.updateRecruiterThreadReadState(thread.job._id, thread._id, true);
                setThreads((prev) => prev.map((item) => item._id === thread._id ? { ...item, unreadCount: 0 } : item));
            } catch {
                // ignore background failure
            }
        }
    };

    const handleSendReply = async () => {
        if (!selectedThread || !reply.trim()) return;
        setSending(true);
        try {
            const data = await api.sendRecruiterThreadMessage(selectedThread.job._id, selectedThread._id, reply.trim());
            if (data.success) {
                setThreads((prev) => prev.map((thread) => thread._id === selectedThread._id ? { ...data.thread, unreadCount: 0 } : thread));
                setReply('');
                addToast('Reply sent', 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to send reply', 'error');
        } finally {
            setSending(false);
        }
    };

    const toggleReadState = async () => {
        if (!selectedThread) return;
        const markRead = selectedThread.unreadCount > 0;
        try {
            await api.updateRecruiterThreadReadState(selectedThread.job._id, selectedThread._id, markRead);
            setThreads((prev) => prev.map((thread) => (
                thread._id === selectedThread._id
                    ? {
                        ...thread,
                        unreadCount: markRead ? 0 : (thread.messages || []).filter((msg) => msg.recipientRole === 'recruiter').length || 1,
                    }
                    : thread
            )));
            addToast(markRead ? 'Marked as read' : 'Marked as unread', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to update read state', 'error');
        }
    };

    if (loading) {
        return (
            <div className="analyzing-state">
                <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                <p>Loading recruiter inbox...</p>
            </div>
        );
    }

    return (
        <div className="page-inbox">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Recruiter Inbox</h1>
                    <p className="page-subtitle">Threaded messages from applicants, grouped by application</p>
                </div>
            </motion.div>

            {threads.length === 0 ? (
                <div className="empty-state-card">
                    <div className="empty-state-icon"><Inbox size={40} /></div>
                    <h3>No Messages Yet</h3>
                    <p>Candidate messages and application conversations will appear here.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', gap: 'var(--space-5)', minHeight: 540 }}>
                    <div style={{ flex: '0 0 360px', display: 'grid', gap: 8 }}>
                        {threads.map((thread) => (
                            <button
                                key={thread._id}
                                className="settings-card"
                                onClick={() => handleOpenThread(thread)}
                                style={{
                                    textAlign: 'left',
                                    borderColor: selectedId === thread._id ? 'var(--primary-500)' : 'var(--border-primary)',
                                    cursor: 'pointer',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                                    <strong>{thread.applicant?.name || thread.profileSnapshot?.name || 'Applicant'}</strong>
                                    {thread.unreadCount > 0 && <span className="badge badge-primary">{thread.unreadCount}</span>}
                                </div>
                                <div style={{ marginTop: 6, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                                    <Briefcase size={14} /> {thread.job?.title || 'Application'}
                                </div>
                                <div style={{ marginTop: 6, fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                                    ATS {thread.profileSnapshot?.atsScore ?? thread.matchScore ?? 0}% • {thread.status}
                                </div>
                            </button>
                        ))}
                    </div>

                    <div className="settings-card" style={{ flex: 1 }}>
                        {selectedThread ? (
                            <>
                                <div className="settings-card-header">
                                    <User size={20} />
                                    <h3>{selectedThread.applicant?.name || selectedThread.profileSnapshot?.name || 'Applicant'}</h3>
                                </div>
                                <div className="settings-card-body" style={{ display: 'grid', gap: 16 }}>
                                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)' }}>
                                        <span><Briefcase size={14} /> {selectedThread.job?.title}</span>
                                        <span><CheckCircle size={14} /> {selectedThread.status}</span>
                                        <span>ATS {selectedThread.profileSnapshot?.atsScore ?? selectedThread.matchScore ?? 0}%</span>
                                    </div>
                                    <div style={{ display: 'grid', gap: 12, maxHeight: 340, overflowY: 'auto' }}>
                                        {selectedThread.messages.map((threadMessage) => (
                                            <div
                                                key={threadMessage._id}
                                                style={{
                                                    padding: '12px 14px',
                                                    borderRadius: 'var(--radius-lg)',
                                                    background: threadMessage.senderRole === 'recruiter' ? 'var(--primary-50)' : 'var(--surface-2)',
                                                    border: '1px solid var(--border-primary)',
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                                                    <strong>{threadMessage.senderRole === 'recruiter' ? 'You' : (selectedThread.applicant?.name || 'Applicant')}</strong>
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
                                            placeholder="Reply to this applicant..."
                                            value={reply}
                                            onChange={(e) => setReply(e.target.value)}
                                        />
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                        <button className="btn btn-secondary" onClick={toggleReadState}>
                                            {selectedThread.unreadCount > 0 ? <><MailOpen size={16} /> Mark Read</> : <><Mail size={16} /> Mark Unread</>}
                                        </button>
                                        <button className="btn btn-primary" onClick={handleSendReply} disabled={sending || !reply.trim()}>
                                            {sending ? <Loader size={16} className="spin" /> : <><Send size={16} /> Send Reply</>}
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="settings-card-body">Select a thread to view messages.</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
