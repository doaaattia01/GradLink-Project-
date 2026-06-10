import { Router } from 'express';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import Notification from '../models/Notification.js';
import UserNotification from '../models/UserNotification.js';
import CVAnalysis from '../models/CVAnalysis.js';
import User from '../models/User.js';
import { recruiterOnly, requireRole } from '../middleware/auth.js';
import { sendApplicationStatusEmail } from '../services/emailService.js';

const router = Router();
const MIN_JOB_TITLE_LENGTH = 5;
const MIN_JOB_DESCRIPTION_LENGTH = 100;
const LOCATION_TYPE_MAP = {
    remote: 'remote',
    'on-site': 'on-site',
    onsite: 'on-site',
    hybrid: 'hybrid',
};
const EXPERIENCE_LEVEL_MAP = {
    student: 'student',
    junior: 'junior',
    'mid-level': 'mid-level',
    'mid level': 'mid-level',
    midlevel: 'mid-level',
    senior: 'senior',
};
const ATS_STRICTNESS_MAP = {
    lenient: { id: 'lenient', label: 'Lenient', threshold: 40 },
    balanced: { id: 'balanced', label: 'Balanced', threshold: 60 },
    strict: { id: 'strict', label: 'Strict', threshold: 80 },
};
const SKILL_ALIASES = {
    js: 'javascript',
    javascript: 'javascript',
    ts: 'typescript',
    typescript: 'typescript',
    react: 'react',
    reactjs: 'react',
    'react.js': 'react',
    node: 'nodejs',
    nodejs: 'nodejs',
    'node.js': 'nodejs',
    ux: 'user experience',
    'user experience': 'user experience',
    ml: 'machine learning',
    'machine learning': 'machine learning',
    ai: 'artificial intelligence',
    'artificial intelligence': 'artificial intelligence',
    css: 'css',
    css3: 'css',
    postgres: 'postgresql',
    postgresql: 'postgresql',
    sql: 'sql',
    k8s: 'kubernetes',
    kubernetes: 'kubernetes',
    mongo: 'mongodb',
    mongodb: 'mongodb',
    html: 'html',
    html5: 'html',
    rest: 'rest api',
    api: 'rest api',
    apis: 'rest api',
    gitlab: 'git',
    github: 'git',
};

function normalizeLocationType(value) {
    const key = String(value || '').trim().toLowerCase();
    return LOCATION_TYPE_MAP[key] || null;
}

function normalizeExperienceLevel(value) {
    const key = String(value || '').trim().toLowerCase();
    return EXPERIENCE_LEVEL_MAP[key] || null;
}

function normalizeSkill(skill) {
    const normalized = String(skill || '')
        .trim()
        .toLowerCase()
        .replace(/[._-]/g, ' ')
        .replace(/\s+/g, ' ');
    return SKILL_ALIASES[normalized] || normalized;
}

function skillTokens(skill) {
    return normalizeSkill(skill).split(/[\s/+,&()-]+/).filter(Boolean);
}

function skillsMatch(left, right, strictness = 'balanced') {
    const a = normalizeSkill(left);
    const b = normalizeSkill(right);
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.includes(b) || b.includes(a)) return true;

    const aTokens = skillTokens(a);
    const bTokens = skillTokens(b);
    const overlap = aTokens.filter((token) => bTokens.includes(token)).length;
    const threshold = strictness === 'strict' ? 1 : strictness === 'flexible' ? 0.5 : 0.75;

    return overlap > 0 && overlap / Math.max(aTokens.length, bTokens.length, 1) >= threshold;
}

function calculateMatchedSkills(candidateSkills = [], requiredSkills = [], strictness = 'balanced') {
    const dedupedCandidateSkills = [...new Set(candidateSkills.map((skill) => String(skill || '').trim()).filter(Boolean))];
    return requiredSkills.filter((requiredSkill) =>
        dedupedCandidateSkills.some((candidateSkill) => skillsMatch(candidateSkill, requiredSkill, strictness))
    );
}

function validateJobInput(payload) {
    const errors = {};
    const normalizedTitle = String(payload.title || '').trim();
    const normalizedDescription = String(payload.description || '').trim();
    const normalizedLocation = String(payload.location || '').trim();
    const requiredSkills = Array.isArray(payload.requiredSkills)
        ? payload.requiredSkills.map((skill) => String(skill || '').trim()).filter(Boolean)
        : [];
    const normalizedAtsStrictness = ATS_STRICTNESS_MAP[String(payload.atsStrictness || 'balanced').trim().toLowerCase()]?.id || 'balanced';

    if (!normalizedTitle) {
        errors.title = 'Job title is required';
    } else if (normalizedTitle.length < MIN_JOB_TITLE_LENGTH) {
        errors.title = `Job title must be at least ${MIN_JOB_TITLE_LENGTH} characters`;
    }

    if (!normalizedDescription) {
        errors.description = 'Job description is required';
    } else if (normalizedDescription.length < MIN_JOB_DESCRIPTION_LENGTH) {
        errors.description = `Job description must be at least ${MIN_JOB_DESCRIPTION_LENGTH} characters`;
    }

    if (!requiredSkills.length) {
        errors.requiredSkills = 'Add at least one requirement';
    }

    if (!normalizedLocation) {
        errors.location = 'Location is required';
    }

    const normalizedLocationType = normalizeLocationType(payload.locationType);
    if (!normalizedLocationType) {
        errors.locationType = 'Choose a valid location type';
    }

    const normalizedExperienceLevel = normalizeExperienceLevel(payload.experienceLevel);
    if (!normalizedExperienceLevel) {
        errors.experienceLevel = 'Choose a valid experience level';
    }

    return {
        errors,
        normalized: {
            title: normalizedTitle,
            description: normalizedDescription,
            location: normalizedLocation,
            locationType: normalizedLocationType,
            experienceLevel: normalizedExperienceLevel,
            requiredSkills,
            atsStrictness: normalizedAtsStrictness,
        },
    };
}

function getAtsStrictnessMeta(value) {
    return ATS_STRICTNESS_MAP[String(value || 'balanced').trim().toLowerCase()] || ATS_STRICTNESS_MAP.balanced;
}

async function createUserStatusNotification({
    userId,
    sentBy,
    title,
    message,
    actionUrl = '',
    emailEnabled = false,
    metadata = {},
}) {
    const notification = await Notification.create({
        title,
        message,
        type: 'account',
        priority: 'high',
        targetType: 'specific_users',
        targetValue: [String(userId)],
        channels: {
            inApp: true,
            email: emailEnabled,
        },
        actionUrl,
        metadata,
        sentBy,
        sentAt: new Date(),
        status: 'sent',
        recipientCount: 1,
    });

    await UserNotification.create({
        user: userId,
        notification: notification._id,
    });

    return notification;
}

function serializeApplicationThread(application, recruiter, job) {
    const messages = (application.messages || []).map((message) => ({
        _id: message._id,
        sender: message.sender,
        senderRole: message.senderRole,
        recipientRole: message.recipientRole,
        body: message.body,
        isRead: message.isRead,
        readAt: message.readAt,
        createdAt: message.createdAt,
    }));
    const lastMessage = messages[messages.length - 1] || null;

    return {
        _id: application._id,
        job: job ? {
            _id: job._id,
            title: job.title,
            companyName: job.companyName,
            location: job.location,
            locationType: job.locationType,
            experienceLevel: job.experienceLevel,
        } : null,
        recruiter: recruiter ? {
            _id: recruiter._id,
            name: recruiter.name,
            email: recruiter.email,
            companyName: recruiter.companyName,
            avatar: recruiter.avatar,
        } : null,
        applicant: application.applicant,
        profileSnapshot: application.profileSnapshot,
        coverLetter: application.coverLetter,
        status: application.status,
        matchScore: application.matchScore,
        matchedSkills: application.matchedSkills || [],
        messages,
        lastMessage,
        updatedAt: application.updatedAt,
        createdAt: application.createdAt,
    };
}

async function findRecruiterOwnedApplication(recruiterId, jobId, appId) {
    const job = await Job.findOne({ _id: jobId, recruiter: recruiterId });
    if (!job) return { job: null, application: null };

    const application = await JobApplication.findOne({ _id: appId, job: job._id })
        .populate('applicant', 'name email avatar level xp selectedCareerTrack')
        .populate('messages.sender', 'name role companyName avatar')
        .populate('job', 'title companyName location locationType experienceLevel requiredSkills')
        .populate({
            path: 'job',
            populate: { path: 'recruiter', select: 'name email companyName avatar' },
        });

    return { job, application };
}

router.post('/', recruiterOnly, async (req, res) => {
    try {
        const { errors, normalized } = validateJobInput(req.body);
        if (Object.keys(errors).length > 0) {
            return res.status(400).json({ success: false, message: 'Job posting validation failed', errors });
        }

        const job = await Job.create({
            recruiter: req.user._id,
            title: normalized.title,
            description: normalized.description,
            salaryMin: req.body.salaryMin || null,
            salaryMax: req.body.salaryMax || null,
            salaryCurrency: req.body.salaryCurrency || 'USD',
            locationType: normalized.locationType,
            experienceLevel: normalized.experienceLevel,
            requiredSkills: normalized.requiredSkills,
            atsStrictness: normalized.atsStrictness,
            companyName: String(req.body.companyName || req.user.companyName || '').trim(),
            location: normalized.location,
            status: req.body.status || 'active',
        });

        res.status(201).json({ success: true, job });
    } catch (error) {
        console.error('Create job error:', error);
        res.status(500).json({ success: false, message: 'Failed to create job posting' });
    }
});

router.get('/my', recruiterOnly, async (req, res) => {
    try {
        const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }).lean();
        res.json({ success: true, jobs });
    } catch (error) {
        console.error('Get my jobs error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch jobs' });
    }
});

router.get('/my/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({ _id: req.params.jobId, recruiter: req.user._id }).lean();
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const applicationCount = await JobApplication.countDocuments({ job: job._id });
        res.json({ success: true, job: { ...job, applicationCount } });
    } catch (error) {
        console.error('Get job error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch job' });
    }
});

router.put('/my/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({ _id: req.params.jobId, recruiter: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const { errors, normalized } = validateJobInput({
            ...job.toObject(),
            ...req.body,
            requiredSkills: req.body.requiredSkills ?? job.requiredSkills,
            location: req.body.location ?? job.location,
        });
        if (Object.keys(errors).length > 0) {
            return res.status(400).json({ success: false, message: 'Job posting validation failed', errors });
        }

        job.title = normalized.title;
        job.description = normalized.description;
        job.location = normalized.location;
        job.locationType = normalized.locationType;
        job.experienceLevel = normalized.experienceLevel;
        job.requiredSkills = normalized.requiredSkills;
        job.atsStrictness = normalized.atsStrictness;
        job.salaryMin = req.body.salaryMin || null;
        job.salaryMax = req.body.salaryMax || null;
        job.salaryCurrency = req.body.salaryCurrency || 'USD';
        job.companyName = String(req.body.companyName || req.user.companyName || '').trim();
        if (req.body.status) {
            job.status = req.body.status;
        }

        await job.save();
        res.json({ success: true, job });
    } catch (error) {
        console.error('Update job error:', error);
        res.status(500).json({ success: false, message: 'Failed to update job' });
    }
});

router.delete('/my/:jobId', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOneAndDelete({ _id: req.params.jobId, recruiter: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        await JobApplication.deleteMany({ job: job._id });
        res.json({ success: true, message: 'Job deleted' });
    } catch (error) {
        console.error('Delete job error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete job' });
    }
});

router.get('/my/:jobId/applicants', recruiterOnly, async (req, res) => {
    try {
        const job = await Job.findOne({ _id: req.params.jobId, recruiter: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        const strictnessMeta = getAtsStrictnessMeta(job.atsStrictness);
        const applications = await JobApplication.find({ job: job._id })
            .populate('applicant', 'name email avatar level xp selectedCareerTrack')
            .sort({ matchScore: -1, createdAt: -1 })
            .lean();

        res.json({
            success: true,
            applications: applications.map((application) => ({
                ...application,
                belowThreshold: Number(application.profileSnapshot?.atsScore || 0) < strictnessMeta.threshold,
            })),
            job: {
                ...job.toObject(),
                atsStrictnessMeta: strictnessMeta,
            },
        });
    } catch (error) {
        console.error('Get applicants error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch applicants' });
    }
});

router.get('/my/:jobId/applicants/:appId', recruiterOnly, async (req, res) => {
    try {
        const { job, application } = await findRecruiterOwnedApplication(req.user._id, req.params.jobId, req.params.appId);
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }
        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        res.json({ success: true, application, job });
    } catch (error) {
        console.error('Get applicant profile error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch applicant profile' });
    }
});

router.get('/recruiter/inbox', recruiterOnly, async (req, res) => {
    try {
        const applications = await JobApplication.find()
            .populate({
                path: 'job',
                match: { recruiter: req.user._id },
                populate: { path: 'recruiter', select: 'name email companyName avatar' },
                select: 'title companyName location locationType experienceLevel recruiter',
            })
            .populate('applicant', 'name email avatar level xp selectedCareerTrack')
            .populate('messages.sender', 'name role companyName avatar')
            .sort({ updatedAt: -1, createdAt: -1 });

        const threads = applications
            .filter((application) => application.job)
            .map((application) => {
                const thread = serializeApplicationThread(application, application.job?.recruiter, application.job);
                const unreadCount = (application.messages || []).filter(
                    (message) => message.recipientRole === 'recruiter' && !message.isRead
                ).length;

                return {
                    ...thread,
                    unreadCount,
                    groupKey: String(application.applicant?._id || application.profileSnapshot?.email || application._id),
                };
            })
            .sort((a, b) => new Date(b.lastMessage?.createdAt || b.updatedAt).getTime() - new Date(a.lastMessage?.createdAt || a.updatedAt).getTime());

        res.json({
            success: true,
            threads,
            stats: {
                total: threads.length,
                unread: threads.filter((thread) => thread.unreadCount > 0).length,
                applications: threads.length,
            },
        });
    } catch (error) {
        console.error('Recruiter inbox error:', error);
        res.status(500).json({ success: false, message: 'Failed to load recruiter inbox' });
    }
});

router.put('/my/:jobId/applicants/:appId/status', recruiterOnly, async (req, res) => {
    try {
        const { status } = req.body;
        if (!['pending', 'reviewed', 'shortlisted', 'accepted', 'rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status' });
        }

        const { job, application } = await findRecruiterOwnedApplication(req.user._id, req.params.jobId, req.params.appId);
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }
        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        const previousStatus = application.status;
        application.status = status;
        await application.save();

        if (previousStatus !== status) {
            const applicant = await User.findById(application.applicant?._id || application.applicant).select('name email settings');
            if (applicant) {
                const companyLabel = job.companyName || req.user.companyName || 'a recruiter';
                const statusTitles = {
                    pending: 'Application update',
                    reviewed: 'Application reviewed',
                    shortlisted: 'You were shortlisted',
                    accepted: 'Application accepted',
                    rejected: 'Application update',
                };
                const statusMessages = {
                    pending: `Your application for ${job.title} at ${companyLabel} is currently pending review.`,
                    reviewed: `Your application for ${job.title} at ${companyLabel} is now under review.`,
                    shortlisted: `Your application for ${job.title} at ${companyLabel} has been shortlisted.`,
                    accepted: `Your application for ${job.title} at ${companyLabel} has been accepted.`,
                    rejected: `Your application for ${job.title} at ${companyLabel} was not selected this time.`,
                };

                const notifyShortlist = status === 'shortlisted' && applicant.settings?.applicantNotifications?.shortlisted !== false;
                const notifyStatusChange = applicant.settings?.applicantNotifications?.applicationStatusChange !== false;
                if (notifyShortlist || notifyStatusChange) {
                    await createUserStatusNotification({
                        userId: applicant._id,
                        sentBy: req.user._id,
                        title: statusTitles[status] || 'Application update',
                        message: statusMessages[status] || `Your application status for ${job.title} changed to ${status}.`,
                        actionUrl: '/dashboard/inbox',
                        emailEnabled: !!applicant.settings?.emailNotifications,
                        metadata: { jobId: job._id, applicationId: application._id, status },
                    });
                }

                if (applicant.settings?.emailNotifications && applicant.email) {
                    await sendApplicationStatusEmail({
                        toEmail: applicant.email,
                        userName: applicant.name,
                        jobTitle: job.title,
                        status,
                        companyName: companyLabel,
                    });
                }
            }
        }

        res.json({ success: true, application });
    } catch (error) {
        console.error('Update app status error:', error);
        res.status(500).json({ success: false, message: 'Failed to update application status' });
    }
});

router.post('/my/:jobId/applicants/:appId/messages', recruiterOnly, async (req, res) => {
    try {
        const messageBody = String(req.body.message || '').trim();
        if (!messageBody) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }

        const { job, application } = await findRecruiterOwnedApplication(req.user._id, req.params.jobId, req.params.appId);
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }
        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        application.messages.push({
            sender: req.user._id,
            senderRole: 'recruiter',
            recipientRole: 'user',
            body: messageBody,
            isRead: false,
        });
        await application.save();

        const applicant = await User.findById(application.applicant?._id || application.applicant).select('settings');
        if (applicant?.settings?.applicantNotifications?.applicationStatusChange !== false) {
            await createUserStatusNotification({
                userId: applicant._id,
                sentBy: req.user._id,
                title: 'New recruiter message',
                message: `You received a new message about ${job.title}.`,
                actionUrl: '/dashboard/inbox',
                emailEnabled: !!applicant.settings?.emailNotifications,
                metadata: { jobId: job._id, applicationId: application._id, type: 'message' },
            });
        }

        const refreshed = await JobApplication.findById(application._id)
            .populate('applicant', 'name email avatar level xp selectedCareerTrack')
            .populate('messages.sender', 'name role companyName avatar')
            .populate({
                path: 'job',
                populate: { path: 'recruiter', select: 'name email companyName avatar' },
            });

        res.json({ success: true, thread: serializeApplicationThread(refreshed, refreshed.job?.recruiter, refreshed.job) });
    } catch (error) {
        console.error('Recruiter message error:', error);
        res.status(500).json({ success: false, message: 'Failed to send message' });
    }
});

router.put('/my/:jobId/applicants/:appId/messages/read', recruiterOnly, async (req, res) => {
    try {
        const read = req.body.read !== false;
        const { job, application } = await findRecruiterOwnedApplication(req.user._id, req.params.jobId, req.params.appId);
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }
        if (!application) {
            return res.status(404).json({ success: false, message: 'Application not found' });
        }

        application.messages.forEach((message) => {
            if (message.recipientRole === 'recruiter') {
                message.isRead = read;
                message.readAt = read ? new Date() : null;
            }
        });
        await application.save();

        res.json({ success: true });
    } catch (error) {
        console.error('Recruiter read state error:', error);
        res.status(500).json({ success: false, message: 'Failed to update read state' });
    }
});

router.get('/applications/mine/threads', requireRole('user'), async (req, res) => {
    try {
        const applications = await JobApplication.find({ applicant: req.user._id })
            .populate({
                path: 'job',
                select: 'title companyName location locationType experienceLevel recruiter',
                populate: { path: 'recruiter', select: 'name email companyName avatar' },
            })
            .populate('messages.sender', 'name role companyName avatar')
            .sort({ updatedAt: -1, createdAt: -1 });

        const threads = applications.map((application) => {
            const thread = serializeApplicationThread(application, application.job?.recruiter, application.job);
            const unreadCount = (application.messages || []).filter(
                (message) => message.recipientRole === 'user' && !message.isRead
            ).length;
            return { ...thread, unreadCount };
        });

        res.json({ success: true, threads });
    } catch (error) {
        console.error('Candidate inbox error:', error);
        res.status(500).json({ success: false, message: 'Failed to load inbox threads' });
    }
});

router.post('/applications/:appId/messages', requireRole('user'), async (req, res) => {
    try {
        const messageBody = String(req.body.message || '').trim();
        if (!messageBody) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }

        const application = await JobApplication.findOne({
            _id: req.params.appId,
            applicant: req.user._id,
        }).populate({
            path: 'job',
            select: 'title companyName recruiter location locationType experienceLevel',
            populate: { path: 'recruiter', select: 'name email companyName avatar settings' },
        });

        if (!application || !application.job) {
            return res.status(404).json({ success: false, message: 'Application thread not found' });
        }

        application.messages.push({
            sender: req.user._id,
            senderRole: 'user',
            recipientRole: 'recruiter',
            body: messageBody,
            isRead: false,
        });
        await application.save();

        const recruiter = application.job.recruiter;
        if (recruiter?.settings?.recruiterNotifications?.newApplicationReceived !== false) {
            await createUserStatusNotification({
                userId: recruiter._id,
                sentBy: req.user._id,
                title: 'New applicant message',
                message: `${req.user.name} sent a new message about ${application.job.title}.`,
                actionUrl: '/recruiter/inbox',
                emailEnabled: !!recruiter.settings?.emailNotifications,
                metadata: { jobId: application.job._id, applicationId: application._id, type: 'message' },
            });
        }

        const refreshed = await JobApplication.findById(application._id)
            .populate('messages.sender', 'name role companyName avatar')
            .populate({
                path: 'job',
                select: 'title companyName recruiter location locationType experienceLevel',
                populate: { path: 'recruiter', select: 'name email companyName avatar' },
            });

        res.json({ success: true, thread: serializeApplicationThread(refreshed, refreshed.job?.recruiter, refreshed.job) });
    } catch (error) {
        console.error('Candidate message error:', error);
        res.status(500).json({ success: false, message: 'Failed to send message' });
    }
});

router.put('/applications/:appId/messages/read', requireRole('user'), async (req, res) => {
    try {
        const application = await JobApplication.findOne({
            _id: req.params.appId,
            applicant: req.user._id,
        });
        if (!application) {
            return res.status(404).json({ success: false, message: 'Application thread not found' });
        }

        application.messages.forEach((message) => {
            if (message.recipientRole === 'user') {
                message.isRead = true;
                message.readAt = new Date();
            }
        });
        await application.save();

        res.json({ success: true });
    } catch (error) {
        console.error('Candidate read state error:', error);
        res.status(500).json({ success: false, message: 'Failed to update read state' });
    }
});

router.get('/', requireRole('user'), async (req, res) => {
    try {
        const { search, locationType, experienceLevel, page = 1, limit = 20 } = req.query;
        const filter = { status: 'active' };

        if (locationType) filter.locationType = locationType;
        if (experienceLevel) filter.experienceLevel = experienceLevel;
        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { requiredSkills: { $regex: search, $options: 'i' } },
            ];
        }

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
        const total = await Job.countDocuments(filter);
        const jobs = await Job.find(filter)
            .select('title companyName location locationType experienceLevel requiredSkills salaryMin salaryMax salaryCurrency createdAt')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit, 10))
            .lean();

        res.json({ success: true, jobs, total, page: parseInt(page, 10), pages: Math.ceil(total / parseInt(limit, 10)) });
    } catch (error) {
        console.error('Browse jobs error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch jobs' });
    }
});

router.get('/applications/mine', requireRole('user'), async (req, res) => {
    try {
        const applications = await JobApplication.find({ applicant: req.user._id })
            .populate('job', 'title companyName location locationType experienceLevel status')
            .sort({ createdAt: -1 })
            .lean();

        res.json({ success: true, applications });
    } catch (error) {
        console.error('Get my applications error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch applications' });
    }
});

router.get('/recruiter/stats', recruiterOnly, async (req, res) => {
    try {
        const recruiterJobs = await Job.find({ recruiter: req.user._id }).select('_id');
        const jobIds = recruiterJobs.map((job) => job._id);
        const totalJobs = recruiterJobs.length;
        const activeJobs = await Job.countDocuments({ recruiter: req.user._id, status: 'active' });
        const totalApplications = await JobApplication.countDocuments({ job: { $in: jobIds } });
        const pendingApplications = await JobApplication.countDocuments({ job: { $in: jobIds }, status: 'pending' });

        res.json({
            success: true,
            stats: {
                totalJobs,
                activeJobs,
                totalApplications,
                pendingApplications,
            },
        });
    } catch (error) {
        console.error('Recruiter stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch stats' });
    }
});

router.get('/:jobId', requireRole('user'), async (req, res) => {
    try {
        const job = await Job.findOne({ _id: req.params.jobId, status: 'active' }).lean();
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found' });
        }

        res.json({
            success: true,
            job: {
                ...job,
                atsStrictnessMeta: getAtsStrictnessMeta(job.atsStrictness),
            },
        });
    } catch (error) {
        console.error('Get job detail error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch job' });
    }
});

router.post('/:jobId/apply', requireRole('user'), async (req, res) => {
    try {
        const job = await Job.findOne({ _id: req.params.jobId, status: 'active' });
        if (!job) {
            return res.status(404).json({ success: false, message: 'Job not found or no longer active' });
        }

        const existing = await JobApplication.findOne({ job: job._id, applicant: req.user._id });
        if (existing) {
            return res.status(400).json({ success: false, message: 'You have already applied for this job' });
        }

        const latestAnalysis = await CVAnalysis.findOne({ user: req.user._id })
            .sort({ createdAt: -1 })
            .select('extractedData scores')
            .lean();

        const bodySkills = Array.isArray(req.body.skills) ? req.body.skills : [];
        const fallbackSkills = latestAnalysis?.extractedData?.skills || req.user.manualSkills || [];
        const userSkills = [...new Set([...bodySkills, ...fallbackSkills].map((skill) => String(skill || '').trim()).filter(Boolean))];

        const recruiter = await User.findById(job.recruiter).select('settings companyName email');
        const strictness = recruiter?.settings?.recruiterAtsStrictness || 'balanced';
        const matchedSkills = calculateMatchedSkills(userSkills, job.requiredSkills || [], strictness);
        const matchScore = job.requiredSkills.length > 0
            ? Math.round((matchedSkills.length / job.requiredSkills.length) * 100)
            : 0;

        const experienceSummary = String(req.body.experienceSummary || '').trim()
            || latestAnalysis?.extractedData?.experiences?.map((exp) => [exp.title, exp.company].filter(Boolean).join(' at ')).slice(0, 2).join(' | ')
            || '';
        const experienceDetails = Array.isArray(req.body.experienceDetails) && req.body.experienceDetails.length
            ? req.body.experienceDetails
            : (latestAnalysis?.extractedData?.experiences || []).flatMap((exp) => exp.details || []).slice(0, 5);
        const education = Array.isArray(req.body.education) && req.body.education.length
            ? req.body.education
            : latestAnalysis?.extractedData?.education || [];
        const coverLetter = String(req.body.coverLetter || '').trim();

        const application = await JobApplication.create({
            job: job._id,
            applicant: req.user._id,
            profileSnapshot: {
                name: req.user.name,
                email: req.user.email,
                skills: userSkills,
                experience: {
                    summary: experienceSummary,
                    years: Number(req.body.experienceYears || 0),
                    details: Array.isArray(experienceDetails) ? experienceDetails : [],
                },
                education: Array.isArray(education) ? education : [],
                careerTrack: req.user.selectedCareerTrack || '',
                level: req.user.level || 'Beginner',
                atsScore: latestAnalysis?.scores?.ats || 0,
            },
            coverLetter,
            matchScore,
            matchedSkills,
            messages: coverLetter ? [{
                sender: req.user._id,
                senderRole: 'user',
                recipientRole: 'recruiter',
                body: coverLetter,
                isRead: false,
            }] : [],
        });

        await Job.findByIdAndUpdate(job._id, { $inc: { applicantCount: 1 } });

        if (recruiter?.settings?.recruiterNotifications?.newApplicationReceived !== false) {
            await createUserStatusNotification({
                userId: recruiter._id,
                sentBy: req.user._id,
                title: 'New application received',
                message: `${req.user.name} applied for ${job.title} with a ${matchScore}% match score.`,
                actionUrl: '/recruiter/inbox',
                emailEnabled: !!recruiter.settings?.emailNotifications,
                metadata: { jobId: job._id, applicationId: application._id, matchScore },
            });
        }

        res.status(201).json({ success: true, application });
    } catch (error) {
        console.error('Apply error:', error);
        res.status(500).json({ success: false, message: 'Failed to submit application' });
    }
});

export default router;
