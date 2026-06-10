import express from 'express';
import User from '../models/User.js';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import Interview from '../models/Interview.js';
import CVAnalysis from '../models/CVAnalysis.js';
import AuditLog from '../models/AuditLog.js';
import Notification from '../models/Notification.js';
import UserNotification from '../models/UserNotification.js';
import QuestionBank from '../models/QuestionBank.js';
import SystemConfig from '../models/SystemConfig.js';
import AnalyticsSnapshot from '../models/AnalyticsSnapshot.js';
import { superAdminOnly } from '../middleware/auth.js';
import { auditAction, setAuditHelpers } from '../middleware/audit.js';

const router = express.Router();

// Apply audit helpers to all admin routes
router.use(setAuditHelpers);

// =============================================
//  ANALYTICS / OVERVIEW
// =============================================

router.get('/analytics/overview', async (req, res) => {
    try {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
        const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

        const [
            totalUsers,
            newUsersToday,
            newUsersYesterday,
            dauToday,
            dauYesterday,
            mau,
            activeJobs,
            totalJobs,
            applicationsToday,
            applicationsYesterday,
            totalApplications,
            interviewsCompleted,
            interviewsPassed,
            usersByRole,
            usersBySubscription,
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ createdAt: { $gte: today } }),
            User.countDocuments({ createdAt: { $gte: yesterday, $lt: today } }),
            User.countDocuments({ lastActiveAt: { $gte: today } }),
            User.countDocuments({ lastActiveAt: { $gte: yesterday, $lt: today } }),
            User.countDocuments({ lastActiveAt: { $gte: monthAgo } }),
            Job.countDocuments({ status: 'active' }),
            Job.countDocuments(),
            JobApplication.countDocuments({ createdAt: { $gte: today } }),
            JobApplication.countDocuments({ createdAt: { $gte: yesterday, $lt: today } }),
            JobApplication.countDocuments(),
            Interview.countDocuments({ status: 'completed' }),
            Interview.countDocuments({ passed: true }),
            User.aggregate([
                { $group: { _id: '$role', count: { $sum: 1 } } }
            ]),
            User.aggregate([
                { $group: { _id: '$subscription.tier', count: { $sum: 1 } } }
            ]),
        ]);

        const passRate = interviewsCompleted > 0
            ? Math.round((interviewsPassed / interviewsCompleted) * 100)
            : 0;

        const dauTrend = dauYesterday > 0
            ? Math.round(((dauToday - dauYesterday) / dauYesterday) * 100)
            : 0;

        const appTrend = applicationsYesterday > 0
            ? Math.round(((applicationsToday - applicationsYesterday) / applicationsYesterday) * 100)
            : 0;

        const rolesMap = {};
        usersByRole.forEach(r => { rolesMap[r._id || 'user'] = r.count; });

        const subsMap = {};
        usersBySubscription.forEach(s => { subsMap[s._id || 'free'] = s.count; });

        // Shortlisted / total for conversion
        const shortlisted = await JobApplication.countDocuments({ status: 'shortlisted' });
        const conversionRate = totalApplications > 0
            ? Math.round((shortlisted / totalApplications) * 100)
            : 0;

        // Avg match score
        const matchAgg = await JobApplication.aggregate([
            { $group: { _id: null, avg: { $avg: '$matchScore' } } }
        ]);
        const avgMatchScore = matchAgg.length > 0 ? Math.round(matchAgg[0].avg) : 0;

        // Pending items for quick actions
        const pendingJobs = await Job.countDocuments({ status: 'pending_review' });
        const flaggedJobs = await Job.countDocuments({ status: 'flagged' });
        const bannedUsers = await User.countDocuments({ isBanned: true });

        res.json({
            success: true,
            overview: {
                totalUsers,
                newUsersToday,
                dau: dauToday,
                dauTrend,
                mau,
                activeJobs,
                totalJobs,
                applicationsToday,
                appTrend,
                totalApplications,
                interviewsCompleted,
                passRate,
                conversionRate,
                avgMatchScore,
                usersByRole: rolesMap,
                usersBySubscription: subsMap,
                pendingJobs,
                flaggedJobs,
                bannedUsers,
            }
        });
    } catch (error) {
        console.error('Analytics overview error:', error);
        res.status(500).json({ success: false, message: 'Failed to load analytics' });
    }
});

router.get('/analytics/users', async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const userGrowth = await User.aggregate([
            { $match: { createdAt: { $gte: startDate } } },
            {
                $group: {
                    _id: {
                        date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        role: '$role'
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.date': 1 } }
        ]);

        const trackPopularity = await User.aggregate([
            { $match: { selectedCareerTrack: { $ne: null } } },
            { $group: { _id: '$selectedCareerTrack', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        res.json({ success: true, userGrowth, trackPopularity });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load user analytics' });
    }
});

router.get('/analytics/jobs', async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const jobsOverTime = await Job.aggregate([
            { $match: { createdAt: { $gte: startDate } } },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        const applicationFunnel = await JobApplication.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        res.json({ success: true, jobsOverTime, applicationFunnel });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load job analytics' });
    }
});

// =============================================
//  USER MANAGEMENT
// =============================================

router.get('/users', async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            role,
            status,
            subscription,
            careerTrack,
            search,
            sort = '-createdAt',
        } = req.query;

        const filter = {};

        if (role) filter.role = role;
        if (careerTrack) filter.selectedCareerTrack = careerTrack;
        if (subscription) filter['subscription.tier'] = subscription;

        if (status === 'banned') filter.isBanned = true;
        else if (status === 'active') filter.isBanned = { $ne: true };
        else if (status === 'unverified') filter.isEmailVerified = false;

        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await User.countDocuments(filter);

        const users = await User.find(filter)
            .select('-password -__v -emailVerificationCode')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        res.json({
            success: true,
            users,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit)),
            }
        });
    } catch (error) {
        console.error('User list error:', error);
        res.status(500).json({ success: false, message: 'Failed to load users' });
    }
});

router.get('/users/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password -__v -emailVerificationCode');
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        // Get activity stats
        const [cvCount, applicationCount, interviewCount] = await Promise.all([
            CVAnalysis.countDocuments({ user: user._id }),
            JobApplication.countDocuments({ applicant: user._id }),
            Interview.countDocuments({ user: user._id }),
        ]);

        const latestAnalysis = await CVAnalysis.findOne({ user: user._id })
            .sort({ createdAt: -1 })
            .select('scores createdAt careerTrack');

        res.json({
            success: true,
            user,
            stats: {
                cvAnalyses: cvCount,
                applications: applicationCount,
                interviews: interviewCount,
                latestCVScore: latestAnalysis?.scores?.overall || null,
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load user' });
    }
});

router.put('/users/:id', auditAction('USER_UPDATE', 'user'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        const previousState = user.toJSON();

        const allowedFields = ['name', 'email', 'role', 'selectedCareerTrack', 'subscription', 'isEmailVerified'];
        const updates = {};
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) updates[field] = req.body[field];
        });

        // Any role change at all must be performed by a super_admin. The previous check
        // only blocked promotions to admin/super_admin, which still allowed a regular
        // admin to demote a super_admin to "user" or escalate other admins' privileges.
        if (updates.role !== undefined && updates.role !== user.role && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Only super admins can change user roles' });
        }
        // Subscription is a billing field — admins can override it for support, but it
        // must be a plain whitelisted tier and never a free-form object.
        if (updates.subscription !== undefined) {
            const tier = updates.subscription?.tier;
            if (!['free', 'pro', 'premium'].includes(tier)) {
                return res.status(400).json({ success: false, message: 'Invalid subscription tier' });
            }
            updates.subscription = {
                tier,
                startDate: new Date(),
                endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            };
        }

        Object.assign(user, updates);
        await user.save();

        req.setAuditContext({ previousState, newState: user.toJSON() });

        res.json({ success: true, user: user.toJSON() });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update user' });
    }
});

router.put('/users/:id/ban', auditAction('USER_BAN', 'user'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        if (['admin', 'super_admin'].includes(user.role)) {
            return res.status(403).json({ success: false, message: 'Cannot ban admin users' });
        }

        user.isBanned = true;
        user.bannedAt = new Date();
        user.bannedReason = req.body.reason || 'Banned by admin';
        await user.save();

        req.setAuditContext({ newState: { isBanned: true, reason: user.bannedReason } });

        res.json({ success: true, message: 'User banned', user: user.toJSON() });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to ban user' });
    }
});

router.put('/users/:id/unban', auditAction('USER_UNBAN', 'user'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        user.isBanned = false;
        user.bannedAt = null;
        user.bannedReason = '';
        await user.save();

        req.setAuditContext({ newState: { isBanned: false } });

        res.json({ success: true, message: 'User unbanned', user: user.toJSON() });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to unban user' });
    }
});

router.put('/users/:id/verify', auditAction('USER_VERIFY', 'user'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        user.isEmailVerified = true;
        user.emailVerificationCode = null;
        user.emailVerificationExpires = null;
        await user.save();

        res.json({ success: true, message: 'User verified', user: user.toJSON() });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to verify user' });
    }
});

router.delete('/users/:id', superAdminOnly, auditAction('USER_DELETE', 'user'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        if (user.role === 'super_admin') {
            return res.status(403).json({ success: false, message: 'Cannot delete super admin' });
        }

        req.setAuditContext({ previousState: user.toJSON() });

        // Cascade delete related data
        await Promise.all([
            CVAnalysis.deleteMany({ user: user._id }),
            JobApplication.deleteMany({ applicant: user._id }),
            Interview.deleteMany({ user: user._id }),
            UserNotification.deleteMany({ user: user._id }),
        ]);

        await User.findByIdAndDelete(req.params.id);

        res.json({ success: true, message: 'User and related data deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete user' });
    }
});

router.get('/users/:id/activity', async (req, res) => {
    try {
        const userId = req.params.id;
        const { page = 1, limit = 30 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Gather activity from multiple collections
        const [applications, interviews, cvAnalyses] = await Promise.all([
            JobApplication.find({ applicant: userId })
                .populate('job', 'title companyName')
                .sort({ createdAt: -1 })
                .limit(20)
                .lean(),
            Interview.find({ user: userId })
                .select('jobSnapshot status finalScore passed createdAt completedAt')
                .sort({ createdAt: -1 })
                .limit(20)
                .lean(),
            CVAnalysis.find({ user: userId })
                .select('scores.overall careerTrack fileName createdAt')
                .sort({ createdAt: -1 })
                .limit(20)
                .lean(),
        ]);

        // Build unified timeline
        const timeline = [
            ...applications.map(a => ({
                type: 'application',
                description: `Applied to ${a.job?.title || 'Unknown'} at ${a.job?.companyName || 'Unknown'}`,
                status: a.status,
                matchScore: a.matchScore,
                date: a.createdAt,
            })),
            ...interviews.map(i => ({
                type: 'interview',
                description: `Interview for ${i.jobSnapshot?.title || 'Unknown'}`,
                status: i.status,
                score: i.finalScore,
                passed: i.passed,
                date: i.completedAt || i.createdAt,
            })),
            ...cvAnalyses.map(c => ({
                type: 'cv_analysis',
                description: `CV Analysis (${c.careerTrack || 'General'})`,
                score: c.scores?.overall,
                date: c.createdAt,
            })),
        ].sort((a, b) => new Date(b.date) - new Date(a.date));

        const paginated = timeline.slice(skip, skip + parseInt(limit));

        res.json({
            success: true,
            activity: paginated,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: timeline.length,
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load activity' });
    }
});

// =============================================
//  JOB MANAGEMENT
// =============================================

router.get('/jobs', async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            status,
            search,
            sort = '-createdAt',
        } = req.query;

        const filter = {};
        if (status) filter.status = status;
        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: 'i' } },
                { companyName: { $regex: search, $options: 'i' } },
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await Job.countDocuments(filter);

        const jobs = await Job.find(filter)
            .populate('recruiter', 'name email companyName')
            .populate('moderatedBy', 'name email')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        res.json({
            success: true,
            jobs,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit)),
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load jobs' });
    }
});

router.get('/jobs/flagged', async (req, res) => {
    try {
        const jobs = await Job.find({ status: { $in: ['flagged', 'pending_review'] } })
            .populate('recruiter', 'name email companyName')
            .sort({ createdAt: -1 });

        res.json({ success: true, jobs });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load flagged jobs' });
    }
});

router.get('/jobs/:id', async (req, res) => {
    try {
        const job = await Job.findById(req.params.id)
            .populate('recruiter', 'name email companyName')
            .populate('moderatedBy', 'name email');

        if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

        const [applicationCount, applicantsByStatus, avgMatchScore] = await Promise.all([
            JobApplication.countDocuments({ job: job._id }),
            JobApplication.aggregate([
                { $match: { job: job._id } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]),
            JobApplication.aggregate([
                { $match: { job: job._id } },
                { $group: { _id: null, avg: { $avg: '$matchScore' } } }
            ]),
        ]);

        const statusMap = {};
        applicantsByStatus.forEach(s => { statusMap[s._id] = s.count; });

        res.json({
            success: true,
            job,
            stats: {
                totalApplications: applicationCount,
                byStatus: statusMap,
                avgMatchScore: avgMatchScore.length > 0 ? Math.round(avgMatchScore[0].avg) : 0,
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load job' });
    }
});

router.put('/jobs/:id', auditAction('JOB_EDIT', 'job'), async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

        const previousState = job.toJSON();

        const allowedFields = ['title', 'description', 'salaryMin', 'salaryMax', 'salaryCurrency',
            'locationType', 'experienceLevel', 'requiredSkills', 'companyName', 'location', 'status'];
        const updates = {};
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) updates[field] = req.body[field];
        });

        Object.assign(job, updates);
        await job.save();

        req.setAuditContext({ previousState, newState: job.toJSON() });

        res.json({ success: true, job });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update job' });
    }
});

router.put('/jobs/:id/moderate', auditAction('JOB_APPROVE', 'job'), async (req, res) => {
    try {
        const { action, note } = req.body; // action: 'approve' | 'reject' | 'flag' | 'remove'
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

        const previousStatus = job.status;

        switch (action) {
            case 'approve':
                job.status = 'active';
                break;
            case 'reject':
                job.status = 'rejected';
                break;
            case 'flag':
                job.status = 'flagged';
                job.flagReason = note || '';
                break;
            case 'remove':
                job.status = 'removed';
                break;
            default:
                return res.status(400).json({ success: false, message: 'Invalid action' });
        }

        job.moderatedBy = req.user._id;
        job.moderatedAt = new Date();
        job.moderationNote = note || '';
        await job.save();

        req.setAuditContext({
            previousState: { status: previousStatus },
            newState: { status: job.status, note: job.moderationNote }
        });

        res.json({ success: true, message: `Job ${action}d`, job });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to moderate job' });
    }
});

router.delete('/jobs/:id', superAdminOnly, auditAction('JOB_DELETE', 'job'), async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

        req.setAuditContext({ previousState: job.toJSON() });

        await Promise.all([
            JobApplication.deleteMany({ job: job._id }),
            Interview.deleteMany({ job: job._id }),
        ]);

        await Job.findByIdAndDelete(req.params.id);

        res.json({ success: true, message: 'Job and related data deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete job' });
    }
});

// =============================================
//  MATCHING CONTROL
// =============================================

router.get('/matching/config', async (req, res) => {
    try {
        const configs = await SystemConfig.find({ category: 'matching' });
        const configMap = {};
        configs.forEach(c => {
            const key = c.key.replace('matching.', '');
            configMap[key] = c.value;
        });

        // Provide defaults if not configured yet
        const defaults = {
            skill_weight: 0.40,
            experience_weight: 0.25,
            education_weight: 0.15,
            career_alignment_weight: 0.10,
            interview_weight: 0.10,
            min_score_threshold: 60,
            fuzzy_matching: true,
        };

        res.json({ success: true, config: { ...defaults, ...configMap } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load matching config' });
    }
});

router.put('/matching/config', superAdminOnly, auditAction('MATCHING_CONFIG', 'config'), async (req, res) => {
    try {
        const updates = req.body;
        const results = {};

        for (const [key, value] of Object.entries(updates)) {
            const fullKey = `matching.${key}`;
            const existing = await SystemConfig.findOne({ key: fullKey });

            if (existing) {
                existing.value = value;
                existing.lastModifiedBy = req.user._id;
                await existing.save();
            } else {
                await SystemConfig.create({
                    key: fullKey,
                    value,
                    category: 'matching',
                    description: `Matching weight: ${key}`,
                    lastModifiedBy: req.user._id,
                });
            }
            results[key] = value;
        }

        // Validate weights sum to 1.0
        const weightKeys = ['skill_weight', 'experience_weight', 'education_weight', 'career_alignment_weight', 'interview_weight'];
        const totalWeight = weightKeys.reduce((sum, k) => sum + (results[k] || 0), 0);
        if (Object.keys(results).some(k => weightKeys.includes(k)) && Math.abs(totalWeight - 1.0) > 0.01) {
            return res.status(400).json({
                success: false,
                message: `Weights must sum to 1.0 (current: ${totalWeight.toFixed(2)})`
            });
        }

        req.setAuditContext({ newState: results });

        res.json({ success: true, config: results, message: 'Matching configuration updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update matching config' });
    }
});

// =============================================
//  INTERVIEW / QUESTION BANK CONTROL
// =============================================

router.get('/questions', async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            type,
            difficulty,
            skill,
            search,
            active,
            sort = '-createdAt',
        } = req.query;

        const filter = {};
        if (type) filter.questionType = type;
        if (difficulty) filter.difficulty = difficulty;
        if (skill) filter.targetSkills = skill;
        if (active !== undefined) filter.isActive = active === 'true';
        if (search) {
            filter.questionText = { $regex: search, $options: 'i' };
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await QuestionBank.countDocuments(filter);

        const questions = await QuestionBank.find(filter)
            .populate('createdBy', 'name email')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        res.json({
            success: true,
            questions,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit)),
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load questions' });
    }
});

router.post('/questions', auditAction('QUESTION_CREATE', 'question'), async (req, res) => {
    try {
        // Whitelist the same fields the PUT route allows — never spread req.body, or callers
        // can inject arbitrary mongoose fields (e.g. createdBy, _id, audit flags).
        const allowedFields = ['questionText', 'questionType', 'difficulty', 'targetSkills',
            'targetCareerTracks', 'targetExperienceLevel', 'scoringRubric',
            'expectedTimeSeconds', 'sampleAnswer', 'isActive'];
        const payload = { createdBy: req.user._id };
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) payload[field] = req.body[field];
        });
        const question = await QuestionBank.create(payload);

        req.setAuditContext({ newState: question.toJSON() });

        res.status(201).json({ success: true, question });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to create question' });
    }
});

router.put('/questions/:id', auditAction('QUESTION_UPDATE', 'question'), async (req, res) => {
    try {
        const question = await QuestionBank.findById(req.params.id);
        if (!question) return res.status(404).json({ success: false, message: 'Question not found' });

        const previousState = question.toJSON();

        const allowedFields = ['questionText', 'questionType', 'difficulty', 'targetSkills',
            'targetCareerTracks', 'targetExperienceLevel', 'scoringRubric',
            'expectedTimeSeconds', 'sampleAnswer', 'isActive'];

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) question[field] = req.body[field];
        });

        await question.save();

        req.setAuditContext({ previousState, newState: question.toJSON() });

        res.json({ success: true, question });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update question' });
    }
});

router.delete('/questions/:id', auditAction('QUESTION_DELETE', 'question'), async (req, res) => {
    try {
        const question = await QuestionBank.findById(req.params.id);
        if (!question) return res.status(404).json({ success: false, message: 'Question not found' });

        req.setAuditContext({ previousState: question.toJSON() });

        await QuestionBank.findByIdAndDelete(req.params.id);

        res.json({ success: true, message: 'Question deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete question' });
    }
});

router.get('/interviews/config', async (req, res) => {
    try {
        const configs = await SystemConfig.find({ category: 'interview' });
        const configMap = {};
        configs.forEach(c => {
            const key = c.key.replace('interview.', '');
            configMap[key] = c.value;
        });

        const defaults = {
            default_passing_score: 70,
            default_question_count: 3,
            max_attempts: 3,
            retry_cooldown_hours: 24,
        };

        res.json({ success: true, config: { ...defaults, ...configMap } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load interview config' });
    }
});

router.put('/interviews/config', superAdminOnly, auditAction('INTERVIEW_CONFIG', 'config'), async (req, res) => {
    try {
        const updates = req.body;
        for (const [key, value] of Object.entries(updates)) {
            const fullKey = `interview.${key}`;
            await SystemConfig.findOneAndUpdate(
                { key: fullKey },
                { value, lastModifiedBy: req.user._id, category: 'interview' },
                { upsert: true, new: true }
            );
        }

        req.setAuditContext({ newState: updates });

        res.json({ success: true, message: 'Interview configuration updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update interview config' });
    }
});

router.get('/interviews/stats', async (req, res) => {
    try {
        const [total, byStatus, byDifficulty, avgScore] = await Promise.all([
            Interview.countDocuments(),
            Interview.aggregate([
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]),
            Interview.aggregate([
                { $group: { _id: '$overallDifficulty', count: { $sum: 1 }, avgScore: { $avg: '$finalScore' } } }
            ]),
            Interview.aggregate([
                { $match: { status: 'completed' } },
                { $group: { _id: null, avg: { $avg: '$finalScore' } } }
            ]),
        ]);

        res.json({
            success: true,
            stats: {
                total,
                byStatus: Object.fromEntries(byStatus.map(s => [s._id, s.count])),
                byDifficulty: byDifficulty.map(d => ({ difficulty: d._id, count: d.count, avgScore: Math.round(d.avgScore || 0) })),
                averageScore: avgScore.length > 0 ? Math.round(avgScore[0].avg) : 0,
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load interview stats' });
    }
});

// =============================================
//  NOTIFICATIONS
// =============================================

router.get('/notifications', async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await Notification.countDocuments();

        const notifications = await Notification.find()
            .populate('sentBy', 'name email')
            .sort({ sentAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        res.json({
            success: true,
            notifications,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit)),
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load notifications' });
    }
});

router.post('/notifications', auditAction('NOTIFICATION_SEND', 'notification'), async (req, res) => {
    try {
        const { title, message, type, priority, targetType, targetValue, channels } = req.body;

        if (!title || !message || !type) {
            return res.status(400).json({ success: false, message: 'Title, message, and type are required' });
        }

        // Find target users
        let targetFilter = {};
        switch (targetType) {
            case 'role':
                targetFilter.role = { $in: targetValue || [] };
                break;
            case 'career_track':
                targetFilter.selectedCareerTrack = { $in: targetValue || [] };
                break;
            case 'subscription':
                targetFilter['subscription.tier'] = { $in: targetValue || [] };
                break;
            case 'specific_users':
                targetFilter._id = { $in: targetValue || [] };
                break;
            default: // 'all'
                break;
        }

        const targetUsers = await User.find(targetFilter).select('_id').lean();
        const recipientCount = targetUsers.length;

        const notification = await Notification.create({
            title,
            message,
            type,
            priority: priority || 'normal',
            targetType: targetType || 'all',
            targetValue: targetValue || [],
            channels: channels || { inApp: true, email: false },
            sentBy: req.user._id,
            recipientCount,
        });

        // Create per-user notification records (batch insert)
        if (targetUsers.length > 0) {
            const userNotifications = targetUsers.map(u => ({
                user: u._id,
                notification: notification._id,
            }));

            // Batch insert in chunks of 500
            for (let i = 0; i < userNotifications.length; i += 500) {
                const chunk = userNotifications.slice(i, i + 500);
                await UserNotification.insertMany(chunk, { ordered: false }).catch(() => { });
            }
        }

        req.setAuditContext({
            newState: { recipientCount, type, targetType },
            metadata: { notificationId: notification._id }
        });

        res.status(201).json({
            success: true,
            notification,
            recipientCount,
        });
    } catch (error) {
        console.error('Notification send error:', error);
        res.status(500).json({ success: false, message: 'Failed to send notification' });
    }
});

router.get('/notifications/:id', async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id)
            .populate('sentBy', 'name email');

        if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });

        const readCount = await UserNotification.countDocuments({
            notification: notification._id,
            isRead: true,
        });

        res.json({
            success: true,
            notification,
            readCount,
            readRate: notification.recipientCount > 0
                ? Math.round((readCount / notification.recipientCount) * 100)
                : 0,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load notification' });
    }
});

// =============================================
//  CONTENT MANAGEMENT
// =============================================

router.get('/content/career-tracks', async (req, res) => {
    try {
        const tracks = await import('../models/CareerTrack.js').then(m => m.default.find().sort({ title: 1 }));
        res.json({ success: true, tracks });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load career tracks' });
    }
});

router.put('/content/career-tracks/:id', auditAction('CONTENT_UPDATE', 'config'), async (req, res) => {
    try {
        const CareerTrack = (await import('../models/CareerTrack.js')).default;
        const track = await CareerTrack.findOneAndUpdate(
            { id: req.params.id },
            req.body,
            { new: true }
        );

        if (!track) return res.status(404).json({ success: false, message: 'Career track not found' });

        res.json({ success: true, track });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update career track' });
    }
});

// =============================================
//  AUDIT LOGS
// =============================================

router.get('/logs/audit', async (req, res) => {
    try {
        const {
            page = 1,
            limit = 50,
            action,
            resourceType,
            actor,
            sort = '-createdAt',
        } = req.query;

        const filter = {};
        if (action) filter.action = action;
        if (resourceType) filter.resourceType = resourceType;
        if (actor) filter.actor = actor;

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await AuditLog.countDocuments(filter);

        const logs = await AuditLog.find(filter)
            .populate('actor', 'name email')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        res.json({
            success: true,
            logs,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit)),
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load audit logs' });
    }
});

// =============================================
//  SYSTEM CONFIG
// =============================================

router.get('/config', async (req, res) => {
    try {
        const configs = await SystemConfig.find()
            .populate('lastModifiedBy', 'name email')
            .sort({ category: 1, key: 1 });

        const grouped = {};
        configs.forEach(c => {
            if (!grouped[c.category]) grouped[c.category] = [];
            grouped[c.category].push(c);
        });

        res.json({ success: true, config: grouped });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load config' });
    }
});

router.put('/config/:key', superAdminOnly, auditAction('SYSTEM_CONFIG', 'config'), async (req, res) => {
    try {
        const { value } = req.body;
        const config = await SystemConfig.findOneAndUpdate(
            { key: req.params.key },
            { value, lastModifiedBy: req.user._id },
            { new: true }
        );

        if (!config) return res.status(404).json({ success: false, message: 'Config key not found' });

        req.setAuditContext({ newState: { key: req.params.key, value } });

        res.json({ success: true, config });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update config' });
    }
});

export default router;
