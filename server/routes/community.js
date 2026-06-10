import { Router } from 'express';
import CommunityPost from '../models/CommunityPost.js';

const router = Router();
const POSTS_PER_PAGE = 10;

function canContribute(user) {
    return user?.role === 'user';
}

function serializePost(post, currentUser) {
    return {
        _id: post._id,
        author: post.author ? {
            _id: post.author._id,
            name: post.author.name,
            role: post.author.role,
        } : null,
        body: post.body,
        externalLink: post.externalLink,
        likeCount: post.likes?.length || 0,
        commentCount: post.comments?.length || 0,
        isLiked: post.likes?.some((like) => String(like) === String(currentUser?._id)) || false,
        canDelete: String(post.author?._id) === String(currentUser?._id),
        comments: (post.comments || []).map((comment) => ({
            _id: comment._id,
            author: comment.author ? {
                _id: comment.author._id,
                name: comment.author.name,
                role: comment.author.role,
            } : null,
            body: comment.body,
            createdAt: comment.createdAt,
            canDelete: String(comment.author?._id) === String(currentUser?._id),
        })),
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
    };
}

router.get('/', async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const sort = String(req.query.sort || 'newest').toLowerCase() === 'most-liked' ? 'most-liked' : 'newest';

        const sortStage = sort === 'most-liked'
            ? [{ $addFields: { likeCount: { $size: '$likes' } } }, { $sort: { likeCount: -1, createdAt: -1 } }]
            : [{ $sort: { createdAt: -1 } }];

        const posts = await CommunityPost.aggregate([
            ...sortStage,
            { $skip: (page - 1) * POSTS_PER_PAGE },
            { $limit: POSTS_PER_PAGE },
        ]);

        const hydratedPosts = await CommunityPost.populate(posts, [
            { path: 'author', select: 'name role' },
            { path: 'comments.author', select: 'name role' },
        ]);

        const total = await CommunityPost.countDocuments();
        res.json({
            success: true,
            posts: hydratedPosts.map((post) => serializePost(post, req.user)),
            pagination: {
                page,
                total,
                totalPages: Math.max(1, Math.ceil(total / POSTS_PER_PAGE)),
                pageSize: POSTS_PER_PAGE,
            },
            canContribute: canContribute(req.user),
        });
    } catch (error) {
        console.error('Community feed error:', error);
        res.status(500).json({ success: false, message: 'Failed to load community feed' });
    }
});

router.post('/', async (req, res) => {
    try {
        if (!canContribute(req.user)) {
            return res.status(403).json({ success: false, message: 'Recruiters can only view the community feed' });
        }

        const body = String(req.body.body || '').trim();
        const externalLink = String(req.body.externalLink || '').trim();
        if (!body) {
            return res.status(400).json({ success: false, message: 'Post content is required' });
        }
        if (body.length > 1000) {
            return res.status(400).json({ success: false, message: 'Post content cannot exceed 1000 characters' });
        }

        const post = await CommunityPost.create({
            author: req.user._id,
            body,
            externalLink,
        });
        await post.populate('author', 'name role');

        res.status(201).json({ success: true, post: serializePost(post, req.user) });
    } catch (error) {
        console.error('Create community post error:', error);
        res.status(500).json({ success: false, message: 'Failed to create post' });
    }
});

router.delete('/:postId', async (req, res) => {
    try {
        const post = await CommunityPost.findById(req.params.postId);
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }
        if (String(post.author) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: 'You can only delete your own posts' });
        }

        await post.deleteOne();
        res.json({ success: true });
    } catch (error) {
        console.error('Delete community post error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete post' });
    }
});

router.post('/:postId/comments', async (req, res) => {
    try {
        if (!canContribute(req.user)) {
            return res.status(403).json({ success: false, message: 'Recruiters can only view the community feed' });
        }

        const post = await CommunityPost.findById(req.params.postId);
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }

        const body = String(req.body.body || '').trim();
        if (!body) {
            return res.status(400).json({ success: false, message: 'Comment content is required' });
        }
        if (body.length > 500) {
            return res.status(400).json({ success: false, message: 'Comment cannot exceed 500 characters' });
        }

        post.comments.push({ author: req.user._id, body });
        await post.save();
        await post.populate(['author', 'comments.author']);

        res.status(201).json({ success: true, post: serializePost(post, req.user) });
    } catch (error) {
        console.error('Create community comment error:', error);
        res.status(500).json({ success: false, message: 'Failed to add comment' });
    }
});

router.delete('/:postId/comments/:commentId', async (req, res) => {
    try {
        const post = await CommunityPost.findById(req.params.postId);
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }

        const comment = post.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ success: false, message: 'Comment not found' });
        }
        if (String(comment.author) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: 'You can only delete your own comments' });
        }

        comment.deleteOne();
        await post.save();
        res.json({ success: true });
    } catch (error) {
        console.error('Delete community comment error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete comment' });
    }
});

router.post('/:postId/like', async (req, res) => {
    try {
        if (!canContribute(req.user)) {
            return res.status(403).json({ success: false, message: 'Recruiters can only view the community feed' });
        }
        const post = await CommunityPost.findById(req.params.postId);
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }

        const existingIndex = post.likes.findIndex((like) => String(like) === String(req.user._id));
        if (existingIndex >= 0) {
            post.likes.splice(existingIndex, 1);
        } else {
            post.likes.push(req.user._id);
        }
        await post.save();
        await post.populate(['author', 'comments.author']);

        res.json({ success: true, post: serializePost(post, req.user) });
    } catch (error) {
        console.error('Toggle community like error:', error);
        res.status(500).json({ success: false, message: 'Failed to toggle like' });
    }
});

export default router;
