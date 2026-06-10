import { Router } from 'express';
import CVAnalysis from '../models/CVAnalysis.js';

const router = Router();

// GET /api/growth/stats — Get growth statistics
router.get('/stats', async (req, res) => {
    try {
        const user = req.user;
        const analysesCount = await CVAnalysis.countDocuments({ user: user._id });
        const latestAnalysis = await CVAnalysis.findOne({ user: user._id }).sort({ createdAt: -1 });

        res.json({
            success: true,
            stats: {
                analysesCount,
                completedCourses: user.completedCourses?.length || 0,
                xp: user.xp,
                level: user.level,
                badges: user.badges?.length || 0,
                latestScores: latestAnalysis?.scores || null,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch growth stats' });
    }
});

// GET /api/growth/history — Get score history
router.get('/history', async (req, res) => {
    try {
        const analyses = await CVAnalysis.find({ user: req.user._id })
            .select('scores createdAt careerTrack fileName')
            .sort({ createdAt: 1 })
            .limit(20);

        const history = analyses.map((a, i) => ({
            label: `Analysis ${i + 1}`,
            date: a.createdAt,
            fileName: a.fileName,
            careerReadiness: a.scores.careerReadiness,
            skillMatch: a.scores.skillMatch,
            experience: a.scores.experience,
            cvQuality: a.scores.cvQuality,
            marketCompetitiveness: a.scores.marketCompetitiveness,
        }));

        res.json({ success: true, history });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch score history' });
    }
});

export default router;
