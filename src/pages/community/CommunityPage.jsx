import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, Heart, Send, Trash2, ExternalLink, Loader, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import '../dashboard/DashboardPages.css';

function initials(name = '') {
    return name
        .split(' ')
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase() || '?';
}

function timeLabel(value) {
    const date = new Date(value);
    return date.toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function CommunityPage() {
    const { api, addToast, state } = useApp();
    const [posts, setPosts] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
    const [sort, setSort] = useState('newest');
    const [loading, setLoading] = useState(true);
    const [composer, setComposer] = useState({ body: '', externalLink: '' });
    const [commentDrafts, setCommentDrafts] = useState({});
    const [expandedPosts, setExpandedPosts] = useState({});
    const [readOnly, setReadOnly] = useState(state.user?.role === 'recruiter');

    useEffect(() => {
        fetchFeed(1, sort);
    }, [sort]);

    const fetchFeed = async (page = 1, nextSort = sort) => {
        setLoading(true);
        try {
            const data = await api.getCommunityFeed(page, nextSort);
            if (data.success) {
                setPosts(data.posts || []);
                setPagination(data.pagination || { page: 1, totalPages: 1 });
                setReadOnly(!data.canContribute);
            }
        } catch (err) {
            addToast(err.message || 'Failed to load community feed', 'error');
        } finally {
            setLoading(false);
        }
    };

    const updateSinglePost = (updatedPost) => {
        setPosts((prev) => prev.map((post) => post._id === updatedPost._id ? updatedPost : post));
    };

    const handleCreatePost = async () => {
        if (!composer.body.trim()) {
            addToast('Write something before posting', 'error');
            return;
        }
        try {
            const data = await api.createCommunityPost(composer.body.trim(), composer.externalLink.trim());
            if (data.success) {
                setComposer({ body: '', externalLink: '' });
                await fetchFeed(1, sort);
                addToast('Post published', 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to create post', 'error');
        }
    };

    const handleComment = async (postId) => {
        const body = String(commentDrafts[postId] || '').trim();
        if (!body) return;
        try {
            const data = await api.addCommunityComment(postId, body);
            if (data.success) {
                updateSinglePost(data.post);
                setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
                setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
            }
        } catch (err) {
            addToast(err.message || 'Failed to add comment', 'error');
        }
    };

    const handleLike = async (postId) => {
        try {
            const data = await api.toggleCommunityLike(postId);
            if (data.success) updateSinglePost(data.post);
        } catch (err) {
            addToast(err.message || 'Failed to update like', 'error');
        }
    };

    const handleDeletePost = async (postId) => {
        try {
            await api.deleteCommunityPost(postId);
            setPosts((prev) => prev.filter((post) => post._id !== postId));
            addToast('Post deleted', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to delete post', 'error');
        }
    };

    const handleDeleteComment = async (postId, commentId) => {
        try {
            await api.deleteCommunityComment(postId, commentId);
            await fetchFeed(pagination.page, sort);
            addToast('Comment deleted', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to delete comment', 'error');
        }
    };

    return (
        <div className="page-community">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Community</h1>
                    <p className="page-subtitle">Share advice, progress, and lessons with other candidates.</p>
                </div>
                <div className="filter-group">
                    <select className="input-field filter-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                        <option value="newest">Newest</option>
                        <option value="most-liked">Most Liked</option>
                    </select>
                </div>
            </motion.div>

            {readOnly ? (
                <div className="settings-card" style={{ marginBottom: 24 }}>
                    <div className="settings-card-body">
                        Recruiter mode: you can browse the community feed, but posting and commenting are disabled.
                    </div>
                </div>
            ) : (
                <div className="settings-card" style={{ marginBottom: 24 }}>
                    <div className="settings-card-header">
                        <h3>Create a Post</h3>
                    </div>
                    <div className="settings-card-body" style={{ display: 'grid', gap: 12 }}>
                        <textarea
                            className="input-field"
                            rows={5}
                            maxLength={1000}
                            placeholder="Share something useful with the community..."
                            value={composer.body}
                            onChange={(e) => setComposer((prev) => ({ ...prev, body: e.target.value }))}
                        />
                        <input
                            className="input-field"
                            maxLength={300}
                            placeholder="Optional external link"
                            value={composer.externalLink}
                            onChange={(e) => setComposer((prev) => ({ ...prev, externalLink: e.target.value }))}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{composer.body.length}/1000</span>
                            <button className="btn btn-primary" onClick={handleCreatePost}>
                                <Send size={16} /> Post
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="analyzing-state">
                    <Loader size={40} className="spin" style={{ color: 'var(--primary-500)' }} />
                    <p>Loading community feed...</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: 16 }}>
                    {posts.map((post) => {
                        const expanded = !!expandedPosts[post._id];
                        return (
                            <div key={post._id} className="settings-card">
                                <div className="settings-card-body" style={{ display: 'grid', gap: 14 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                        <div style={{ display: 'flex', gap: 12 }}>
                                            <div className="avatar">{initials(post.author?.name)}</div>
                                            <div>
                                                <strong>{post.author?.name || 'Candidate'}</strong>
                                                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{timeLabel(post.createdAt)}</div>
                                            </div>
                                        </div>
                                        {post.canDelete && (
                                            <button className="btn btn-ghost btn-sm" onClick={() => handleDeletePost(post._id)}>
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>

                                    <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>{post.body}</div>
                                    {post.externalLink && (
                                        <a href={post.externalLink} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                            <ExternalLink size={14} /> {post.externalLink}
                                        </a>
                                    )}

                                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                        <button className="btn btn-secondary btn-sm" onClick={() => handleLike(post._id)} disabled={readOnly}>
                                            <Heart size={14} fill={post.isLiked ? 'currentColor' : 'none'} /> {post.likeCount}
                                        </button>
                                        <button className="btn btn-secondary btn-sm" onClick={() => setExpandedPosts((prev) => ({ ...prev, [post._id]: !expanded }))}>
                                            <MessageSquare size={14} /> {post.commentCount} {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </button>
                                    </div>

                                    {expanded && (
                                        <div style={{ display: 'grid', gap: 12 }}>
                                            {(post.comments || []).map((comment) => (
                                                <div key={comment._id} style={{ padding: 12, borderRadius: 'var(--radius-lg)', background: 'var(--surface-2)', border: '1px solid var(--border-light)' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                                                        <strong style={{ fontSize: 'var(--text-sm)' }}>{comment.author?.name || 'Candidate'}</strong>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{timeLabel(comment.createdAt)}</span>
                                                            {comment.canDelete && (
                                                                <button className="btn btn-ghost btn-sm" onClick={() => handleDeleteComment(post._id, comment._id)}>
                                                                    <Trash2 size={12} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{comment.body}</div>
                                                </div>
                                            ))}

                                            {!readOnly && (
                                                <div style={{ display: 'grid', gap: 10 }}>
                                                    <textarea
                                                        className="input-field"
                                                        rows={3}
                                                        maxLength={500}
                                                        placeholder="Add a comment..."
                                                        value={commentDrafts[post._id] || ''}
                                                        onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post._id]: e.target.value }))}
                                                    />
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{(commentDrafts[post._id] || '').length}/500</span>
                                                        <button className="btn btn-primary btn-sm" onClick={() => handleComment(post._id)}>
                                                            <Send size={14} /> Comment
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 24 }}>
                <button className="btn btn-secondary" disabled={pagination.page <= 1} onClick={() => fetchFeed(pagination.page - 1, sort)}>Previous</button>
                <span style={{ alignSelf: 'center' }}>Page {pagination.page} of {pagination.totalPages}</span>
                <button className="btn btn-secondary" disabled={pagination.page >= pagination.totalPages} onClick={() => fetchFeed(pagination.page + 1, sort)}>Next</button>
            </div>
        </div>
    );
}
