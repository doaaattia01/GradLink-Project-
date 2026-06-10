import { Router } from 'express';
import ChatMessage from '../models/ChatMessage.js';
import { generateChatResponse } from '../services/aiService.js';
import CVAnalysis from '../models/CVAnalysis.js';
import CareerTrack from '../models/CareerTrack.js';

const router = Router();
const FALLBACK_TRACK_TITLES = {
    frontend: 'Frontend Developer',
    backend: 'Backend Developer',
    fullstack: 'Full Stack Developer',
    'data-analyst': 'Data Analyst',
    'data-scientist': 'Data Scientist',
    uiux: 'UI/UX Designer',
    devops: 'DevOps Engineer',
    mobile: 'Mobile Developer',
};

// POST /api/chat/message — Send message to AI advisor
router.post('/message', async (req, res) => {
    try {
        const { message, history = [] } = req.body;
        if (!message || typeof message !== 'string' || !message.trim()) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }

        // Limit message length to prevent abuse
        const trimmedMessage = message.trim().substring(0, 2000);
        const user = req.user;

        // Get latest analysis for context
        const latestAnalysis = await CVAnalysis.findOne({ user: user._id }).sort({ createdAt: -1 });

        const selectedTrackId = user.selectedCareerTrack || null;
        let selectedTrack = null;
        if (selectedTrackId) {
            const dbTrack = await CareerTrack.findOne({ id: selectedTrackId }).lean();
            selectedTrack = dbTrack || {
                id: selectedTrackId,
                title: FALLBACK_TRACK_TITLES[selectedTrackId] || selectedTrackId,
            };
        }

        // Build rich user context for AI. The user's selected onboarding track is the source of truth.
        const userContext = {
            name: user.name,
            scores: latestAnalysis?.scores || null,
            skills: latestAnalysis?.extractedData?.skills || [],
            skillGaps: latestAnalysis?.skillGaps || null,
            level: user.level,
            xp: user.xp,
            selectedCareerTrack: selectedTrack,
        };

        // Get recent chat history directly from frontend request (ephemeral session)
        const recentHistory = history.slice(-10);

        // Generate AI response (no fallback — pure AI)
        const response = await generateChatResponse(trimmedMessage, userContext, recentHistory);

        // We DO NOT save the chat to the database here anymore.
        // It stays purely ephemeral and local to the user's browser session.

        res.json({
            success: true,
            response,
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        console.error('Chat error:', error);
        const message = error.code === 'OLLAMA_UNAVAILABLE'
            ? error.message
            : 'Failed to get AI response. Please try again.';
        res.status(500).json({
            success: false,
            message,
        });
    }
});

// GET /api/chat/history — Get chat history
router.get('/history', async (req, res) => {
    try {
        const chat = await ChatMessage.findOne({ user: req.user._id });
        const messages = chat?.messages?.slice(-50) || [];
        res.json({ success: true, messages });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch chat history' });
    }
});

// DELETE /api/chat/clear — Clear chat history
router.delete('/clear', async (req, res) => {
    try {
        await ChatMessage.deleteMany({ user: req.user._id });
        res.json({ success: true, message: 'Chat history cleared' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to clear chat' });
    }
});

export default router;
