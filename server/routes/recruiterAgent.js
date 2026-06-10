import { Router } from 'express';
import { recruiterOnly, requireRole } from '../middleware/auth.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import Interview from '../models/Interview.js';
import CVAnalysis from '../models/CVAnalysis.js';
import RecruiterOutreach from '../models/RecruiterOutreach.js';
import {
    checkOllamaHealth,
    generateOutreachMessage,
    calculateCandidateJobMatch,
} from '../services/ollamaService.js';

const router = Router();

// ================================================
//  RECRUITER ROUTES
// ================================================

/**
 * GET /api/recruiter-agent/health
 * Check if Ollama + the recruiter model are available
 */
router.get('/health', recruiterOnly, async (req, res) => {
    try {
        const status = await checkOllamaHealth();
        res.json({ success: true, ...status });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

/**
 * POST /api/recruiter-agent/scout/:jobId
 * AI Agent scans ALL candidates and finds matches for a specific job.
 * Generates personalized outreach messages via Ollama.
 */
router.post('/scout/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({
            _id: req.params.jobId,
            recruiter: req.user._id,
        });

        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const minMatch = req.body.minMatchScore || 85;

        // 1. Find all candidates (non-recruiter users with onboarding complete)
        const candidates = await User.find({
            role: 'user',
            onboardingComplete: true,
        }).select('name email selectedCareerTrack level xp badges').lean();

        if (!candidates.length) {
            return res.json({
                success: true,
                message: 'No candidates found in the system',
                scoutedCount: 0,
                outreachSent: 0,
                candidates: [],
            });
        }

        // 2. For each candidate, get their latest CV analysis + interview data
        const results = [];
        let outreachSent = 0;

        for (const candidate of candidates) {
            // Get latest CV analysis
            const latestAnalysis = await CVAnalysis.findOne({ user: candidate._id })
                .sort({ createdAt: -1 })
                .select('extractedData scores careerTrack')
                .lean();

            if (!latestAnalysis?.extractedData?.skills?.length) continue;

            // Calculate skill match
            const matchScore = calculateCandidateJobMatch(
                latestAnalysis.extractedData.skills,
                job.requiredSkills
            );

            if (matchScore < minMatch) continue;

            // Get interview data for this job (if any)
            const interview = await Interview.findOne({
                user: candidate._id,
                job: job._id,
                status: 'passed',
            }).select('finalScore passed').lean();

            // Check if outreach already sent
            const existingOutreach = await RecruiterOutreach.findOne({
                job: job._id,
                candidate: candidate._id,
            }).lean();

            if (existingOutreach) {
                results.push({
                    candidate: candidate.name,
                    matchScore,
                    status: 'already_contacted',
                    outreachId: existingOutreach._id,
                });
                continue;
            }

            // Build candidate data for AI
            const candidateData = {
                name: candidate.name,
                skills: latestAnalysis.extractedData.skills,
                matchScore,
                interviewScore: interview?.finalScore || null,
                interviewPassed: interview?.passed || false,
                level: candidate.level,
                careerTrack: candidate.selectedCareerTrack,
            };

            const jobData = {
                title: job.title,
                companyName: job.companyName,
                requiredSkills: job.requiredSkills,
                experienceLevel: job.experienceLevel,
                location: job.location,
                locationType: job.locationType,
            };

            // Generate AI message via Ollama
            const result = await generateOutreachMessage(candidateData, jobData);

            // Save outreach to database
            const outreach = await RecruiterOutreach.create({
                recruiter: req.user._id,
                job: job._id,
                candidate: candidate._id,
                message: result.message,
                candidateSnapshot: candidateData,
                jobSnapshot: {
                    title: job.title,
                    companyName: job.companyName,
                    requiredSkills: job.requiredSkills,
                    experienceLevel: job.experienceLevel,
                },
            });

            results.push({
                candidate: candidate.name,
                matchScore,
                interviewScore: interview?.finalScore || null,
                messagePreview: result.message.substring(0, 100) + '...',
                source: result.source,
                outreachId: outreach._id,
                status: 'sent',
            });

            outreachSent++;
        }

        res.json({
            success: true,
            message: `AI Recruiter scouted ${candidates.length} candidates. ${outreachSent} new outreach messages sent.`,
            scoutedCount: candidates.length,
            matchedCount: results.length,
            outreachSent,
            results,
        });
    } catch (err) {
        console.error('Scout error:', err);
        res.status(500).json({ success: false, message: 'Scouting failed: ' + err.message });
    }
});

/**
 * GET /api/recruiter-agent/outreach/:jobId
 * Get all outreach messages sent for a specific job
 */
router.get('/outreach/:jobId', recruiterOnly, async (req, res) => {
    try {
        const outreaches = await RecruiterOutreach.find({
            recruiter: req.user._id,
            job: req.params.jobId,
        })
            .populate('candidate', 'name email avatar level')
            .sort({ createdAt: -1 })
            .lean();

        res.json({ success: true, outreaches });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

/**
 * GET /api/recruiter-agent/outreach-detail/:outreachId
 * Get full details of a single outreach message
 */
router.get('/outreach-detail/:outreachId', recruiterOnly, async (req, res) => {
    try {
        const outreach = await RecruiterOutreach.findOne({
            _id: req.params.outreachId,
            recruiter: req.user._id,
        })
            .populate('candidate', 'name email avatar level selectedCareerTrack')
            .populate('job', 'title companyName requiredSkills')
            .lean();

        if (!outreach) {
            return res.status(404).json({ success: false, message: 'Outreach not found' });
        }

        res.json({ success: true, outreach });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ================================================
//  CANDIDATE ROUTES (inbox)
// ================================================

/**
 * GET /api/recruiter-agent/inbox
 * Candidate views their recruiter outreach messages
 */
router.get('/inbox', requireRole('user'), async (req, res) => {
    try {
        const messages = await RecruiterOutreach.find({
            candidate: req.user._id,
        })
            .populate('recruiter', 'name companyName avatar')
            .populate('job', 'title companyName location locationType experienceLevel')
            .sort({ createdAt: -1 })
            .lean();

        // Count unread
        const unreadCount = messages.filter(m => m.status === 'sent').length;

        res.json({ success: true, messages, unreadCount });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

/**
 * PUT /api/recruiter-agent/inbox/:outreachId/read
 * Mark a message as read
 */
router.put('/inbox/:outreachId/read', requireRole('user'), async (req, res) => {
    try {
        const outreach = await RecruiterOutreach.findOneAndUpdate(
            { _id: req.params.outreachId, candidate: req.user._id, status: 'sent' },
            { status: 'read', readAt: new Date() },
            { new: true }
        );

        if (!outreach) {
            return res.status(404).json({ success: false, message: 'Message not found' });
        }

        res.json({ success: true, outreach });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

/**
 * PUT /api/recruiter-agent/inbox/:outreachId/respond
 * Candidate responds: "interested" or "declined"
 */
router.put('/inbox/:outreachId/respond', requireRole('user'), async (req, res) => {
    try {
        const { response, message } = req.body;
        if (!['interested', 'declined'].includes(response)) {
            return res.status(400).json({
                success: false,
                message: 'Response must be "interested" or "declined"',
            });
        }

        const outreach = await RecruiterOutreach.findOneAndUpdate(
            { _id: req.params.outreachId, candidate: req.user._id },
            {
                status: response,
                respondedAt: new Date(),
                candidateResponse: message || '',
            },
            { new: true }
        );

        if (!outreach) {
            return res.status(404).json({ success: false, message: 'Message not found' });
        }

        res.json({ success: true, outreach });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

export default router;
