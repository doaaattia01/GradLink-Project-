import { Router } from 'express';
import Interview from '../models/Interview.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import UserNotification from '../models/UserNotification.js';
import { generateInterviewQuestions, evaluateInterviewAnswer } from '../services/aiService.js';

const router = Router();

// Determine difficulty based on user level and match score
function calcDifficulty(userLevel, matchScore) {
    if (matchScore >= 90 || userLevel === 'Market-Competitive') return 'hard';
    if (matchScore >= 80 || userLevel === 'Job-Ready') return 'medium';
    return 'easy';
}

// POST /api/interview/start — Start a new interview
router.post('/start', async (req, res) => {
    try {
        const { jobId, matchScore, userSkills } = req.body;

        if (!jobId) {
            return res.status(400).json({ success: false, message: 'Job ID is required' });
        }

        const effectiveScore = matchScore || 0;

        // Gate: minimum 75% match
        if (effectiveScore < 60) {
            return res.status(403).json({
                success: false,
                message: 'Minimum 60% match score required to start the practical interview.',
                requiredScore: 60,
                currentScore: effectiveScore,
            });
        }

        // Fetch job
        const job = await Job.findById(jobId);
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        // Check for active interview
        const activeInterview = await Interview.findOne({
            user: req.user._id,
            job: jobId,
            status: 'in_progress',
        });

        if (activeInterview) {
            return res.json({ success: true, interview: activeInterview, resumed: true });
        }

        // Check cooldown from failed attempts
        const lastFailed = await Interview.findOne({
            user: req.user._id,
            job: jobId,
            status: 'failed',
        }).sort({ completedAt: -1 });

        if (lastFailed && lastFailed.retryAvailableAt && new Date() < lastFailed.retryAvailableAt) {
            const retryAt = lastFailed.retryAvailableAt;
            return res.status(429).json({
                success: false,
                message: `Interview retry available after cooldown period.`,
                retryAvailableAt: retryAt,
                hoursRemaining: Math.ceil((retryAt - new Date()) / (1000 * 60 * 60)),
            });
        }

        // Determine attempt number
        const previousAttempts = await Interview.countDocuments({
            user: req.user._id,
            job: jobId,
            status: { $in: ['completed', 'passed', 'failed'] },
        });

        // Check if already passed
        const passedInterview = await Interview.findOne({
            user: req.user._id,
            job: jobId,
            status: 'passed',
        });

        if (passedInterview) {
            return res.json({
                success: true,
                interview: passedInterview,
                alreadyPassed: true,
                message: 'You have already passed this interview!',
            });
        }

        // Calculate difficulty
        const difficulty = calcDifficulty(req.user.level, effectiveScore);

        // Generate questions via AI
        const { questions } = await generateInterviewQuestions(
            {
                title: job.title,
                requiredSkills: job.requiredSkills,
                experienceLevel: job.experienceLevel,
                description: job.description,
            },
            req.user.level,
            effectiveScore,
            difficulty
        );

        // Create interview
        const interview = await Interview.create({
            user: req.user._id,
            job: jobId,
            matchScore: effectiveScore,
            status: 'in_progress',
            questions: questions.map(q => ({
                questionNumber: q.questionNumber,
                questionText: q.questionText,
                questionType: q.questionType || 'general',
                difficulty: q.difficulty || difficulty,
            })),
            totalQuestions: questions.length,
            overallDifficulty: difficulty,
            jobSnapshot: {
                title: job.title,
                companyName: job.companyName,
                requiredSkills: job.requiredSkills,
                experienceLevel: job.experienceLevel,
                description: job.description?.substring(0, 500),
            },
            expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours
            attemptNumber: previousAttempts + 1,
        });

        res.status(201).json({ success: true, interview });
    } catch (error) {
        console.error('Start interview error:', error);
        res.status(500).json({ success: false, message: 'Failed to start interview' });
    }
});

// POST /api/interview/evaluate — Evaluate a single answer
router.post('/evaluate', async (req, res) => {
    try {
        const { interviewId, questionIndex, answer } = req.body;

        if (!interviewId || questionIndex === undefined || questionIndex === null) {
            return res.status(400).json({ success: false, message: 'Interview ID and question index required' });
        }

        const interview = await Interview.findOne({
            _id: interviewId,
            user: req.user._id,
            status: 'in_progress',
        });

        if (!interview) {
            return res.status(404).json({ success: false, message: 'Active interview not found' });
        }

        // Check expiry
        if (interview.expiresAt && new Date() > interview.expiresAt) {
            interview.status = 'expired';
            await interview.save();
            return res.status(410).json({ success: false, message: 'Interview has expired' });
        }

        if (questionIndex < 0 || questionIndex >= interview.questions.length) {
            return res.status(400).json({ success: false, message: 'Invalid question index' });
        }

        const question = interview.questions[questionIndex];

        // Evaluate using AI
        const evaluation = await evaluateInterviewAnswer(
            {
                questionText: question.questionText,
                questionType: question.questionType,
                expectedSkills: [],
                evaluationCriteria: [],
            },
            answer || '',
            { title: interview.jobSnapshot.title }
        );

        // Update the question
        interview.questions[questionIndex].userAnswer = answer || '';
        interview.questions[questionIndex].score = evaluation.score || 0;
        interview.questions[questionIndex].feedback = evaluation.feedback || '';
        interview.questions[questionIndex].strengths = evaluation.strengths || [];
        interview.questions[questionIndex].weaknesses = evaluation.weaknesses || [];
        interview.questions[questionIndex].answeredAt = new Date();

        // Move to next question
        interview.currentQuestion = Math.min(questionIndex + 1, interview.totalQuestions);

        await interview.save();

        res.json({
            success: true,
            evaluation: {
                score: evaluation.score,
                feedback: evaluation.feedback,
                strengths: evaluation.strengths,
                weaknesses: evaluation.weaknesses,
            },
            interview,
        });
    } catch (error) {
        console.error('Evaluate answer error:', error);
        res.status(500).json({ success: false, message: 'Failed to evaluate answer' });
    }
});

// POST /api/interview/complete — Complete the interview
router.post('/complete', async (req, res) => {
    try {
        const { interviewId } = req.body;

        const interview = await Interview.findOne({
            _id: interviewId,
            user: req.user._id,
        });

        if (!interview) {
            return res.status(404).json({ success: false, message: 'Interview not found' });
        }

        if (interview.status !== 'in_progress') {
            return res.json({ success: true, interview, message: 'Interview already completed' });
        }

        // Calculate final score
        const answeredQuestions = interview.questions.filter(q => q.answeredAt);
        const totalScore = answeredQuestions.reduce((sum, q) => sum + (q.score || 0), 0);
        const finalScore = answeredQuestions.length > 0
            ? Math.round(totalScore / answeredQuestions.length)
            : 0;

        const passed = finalScore >= interview.passingThreshold;

        // Generate result summary
        const allStrengths = [...new Set(answeredQuestions.flatMap(q => q.strengths || []))];
        const allWeaknesses = [...new Set(answeredQuestions.flatMap(q => q.weaknesses || []))];

        interview.finalScore = finalScore;
        interview.passed = passed;
        interview.status = passed ? 'passed' : 'failed';
        interview.completedAt = new Date();

        // Set cooldown for failed attempts (24 hours)
        if (!passed) {
            interview.retryAvailableAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        }

        interview.resultSummary = {
            overallFeedback: passed
                ? `Excellent performance! You scored ${finalScore}% on your practical interview for ${interview.jobSnapshot.title}. You've demonstrated strong capabilities and are ready to proceed with your application.`
                : `You scored ${finalScore}% on the practical interview. The passing threshold is ${interview.passingThreshold}%. Focus on the areas identified below and try again after the cooldown period.`,
            strongAreas: allStrengths.slice(0, 5),
            weakAreas: allWeaknesses.slice(0, 5),
            recommendations: passed
                ? ['Submit your application to proceed', 'Highlight these strengths in your cover letter']
                : ['Review the feedback for each question', 'Practice in the weak areas identified', 'You can retry after the 24-hour cooldown'],
        };

        await interview.save();

        // If passed, add badge to user
        if (passed) {
            const user = await User.findById(req.user._id);
            if (user) {
                user.addBadge({
                    id: 'interview_verified',
                    name: 'Interview Verified',
                    icon: '✅',
                });
                user.addXP(50);
                await user.save();
            }

            const job = await Job.findById(interview.job).populate('recruiter', 'settings');
            if (job?.recruiter?.settings?.recruiterNotifications?.applicantPassedInterview !== false) {
                const notification = await Notification.create({
                    title: 'Candidate passed interview',
                    message: `${req.user.name} passed the practical interview for ${job.title} with a score of ${finalScore}%.`,
                    type: 'account',
                    priority: 'high',
                    targetType: 'specific_users',
                    targetValue: [String(job.recruiter._id)],
                    channels: { inApp: true, email: false },
                    actionUrl: '/recruiter/inbox',
                    metadata: { jobId: job._id, candidateId: req.user._id, finalScore },
                    sentBy: req.user._id,
                    sentAt: new Date(),
                    status: 'sent',
                    recipientCount: 1,
                });

                await UserNotification.create({
                    user: job.recruiter._id,
                    notification: notification._id,
                });
            }
        }

        res.json({ success: true, interview });
    } catch (error) {
        console.error('Complete interview error:', error);
        res.status(500).json({ success: false, message: 'Failed to complete interview' });
    }
});

// GET /api/interview/:jobId/status — Check interview status for a job
router.get('/:jobId/status', async (req, res) => {
    try {
        // Find latest interview for this user + job
        const interview = await Interview.findOne({
            user: req.user._id,
            job: req.params.jobId,
        }).sort({ createdAt: -1 });

        if (!interview) {
            return res.json({
                success: true,
                hasInterview: false,
                status: null,
            });
        }

        res.json({
            success: true,
            hasInterview: true,
            status: interview.status,
            interviewId: interview._id,
            finalScore: interview.finalScore,
            passed: interview.passed,
            retryAvailableAt: interview.retryAvailableAt,
            attemptNumber: interview.attemptNumber,
        });
    } catch (error) {
        console.error('Interview status error:', error);
        res.status(500).json({ success: false, message: 'Failed to check interview status' });
    }
});

// GET /api/interview/:id — Get full interview details
router.get('/detail/:id', async (req, res) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            user: req.user._id,
        });

        if (!interview) {
            return res.status(404).json({ success: false, message: 'Interview not found' });
        }

        res.json({ success: true, interview });
    } catch (error) {
        console.error('Get interview error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch interview' });
    }
});

// GET /api/interview/history/mine — Get all interviews for the user
router.get('/history/mine', async (req, res) => {
    try {
        const interviews = await Interview.find({ user: req.user._id })
            .sort({ createdAt: -1 })
            .select('job jobSnapshot status finalScore passed attemptNumber createdAt completedAt')
            .lean();

        res.json({ success: true, interviews });
    } catch (error) {
        console.error('Interview history error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch interview history' });
    }
});

export default router;
