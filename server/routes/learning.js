import { Router } from 'express';
import CVAnalysis from '../models/CVAnalysis.js';
import JobApplication from '../models/JobApplication.js';
import Job from '../models/Job.js';
import Notification from '../models/Notification.js';
import UserNotification from '../models/UserNotification.js';
import LearningPath from '../models/LearningPath.js';
import {
    suggestCoursesForSkill,
    generateChecklistForCourse,
    SUPPORTED_PLATFORMS,
    OllamaUnavailableError,
} from '../services/learningAiService.js';

const router = Router();

// Map an Ollama outage to a clear 503 with a frontend-friendly hint, while
// other unexpected errors become a 500. Used by every Ollama-backed route.
function ollamaErrorResponse(res, err, fallback = 'AI request failed') {
    if (err instanceof OllamaUnavailableError) {
        return res.status(503).json({
            success: false,
            message: err.message || 'AI is not reachable right now.',
            ollama: true,
        });
    }
    console.error(fallback, err);
    return res.status(500).json({ success: false, message: fallback });
}

// Flatten the CVAnalysis.skillGaps buckets ({critical, improvement, competitive})
// into a single deduped array we can use as the source-of-truth list of gaps.
function flattenSkillGaps(skillGaps) {
    if (!skillGaps) return [];
    const buckets = ['critical', 'improvement', 'competitive'];
    const seen = new Map();
    for (const bucket of buckets) {
        for (const item of skillGaps[bucket] || []) {
            const skill = String(item?.skill || '').trim();
            if (!skill) continue;
            const key = skill.toLowerCase();
            if (seen.has(key)) continue;
            seen.set(key, {
                skill,
                category: bucket,
                impact: Number(item?.impact || 0),
                description: item?.description || '',
            });
        }
    }
    return [...seen.values()];
}

async function notifyRecruitersAboutCompletedStep(user, courseTitle, skill) {
    const applications = await JobApplication.find({ applicant: user._id, status: { $in: ['pending', 'reviewed', 'shortlisted', 'accepted'] } })
        .populate('job', 'title recruiter companyName')
        .lean();

    for (const application of applications) {
        if (!application.job?.recruiter) continue;

        const notification = await Notification.create({
            title: 'Applicant completed a course step',
            message: `${user.name} completed ${courseTitle}${skill ? ` for ${skill}` : ''} while applying for ${application.job.title}.`,
            type: 'account',
            priority: 'normal',
            targetType: 'specific_users',
            targetValue: [String(application.job.recruiter)],
            channels: { inApp: true, email: false },
            actionUrl: '/recruiter/inbox',
            metadata: { applicationId: application._id, jobId: application.job._id, courseTitle, skill },
            sentBy: user._id,
            sentAt: new Date(),
            status: 'sent',
            recipientCount: 1,
        });

        await UserNotification.create({
            user: application.job.recruiter,
            notification: notification._id,
        });
    }
}

router.post('/start', async (req, res) => {
    try {
        const { courseTitle, skill, totalSteps = 3 } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const user = req.user;
        const alreadyStarted = user.inProgressCourses?.some((course) => course.title === courseTitle);
        if (alreadyStarted) {
            return res.status(400).json({ success: false, message: 'Course already in progress' });
        }

        if (!user.inProgressCourses) user.inProgressCourses = [];
        user.inProgressCourses.push({
            title: courseTitle,
            skill,
            totalSteps: Math.max(1, Number(totalSteps) || 3),
            completedSteps: 0,
            lastViewedStep: 0,
            status: 'in_progress',
            startedAt: new Date(),
        });

        user.addBadge({ id: 'learner', name: 'Active Learner', icon: 'ðŸ“š' });
        user.addXP(10);
        await user.save();

        res.json({
            success: true,
            message: `Started: ${courseTitle}`,
            user: { xp: user.xp, level: user.level, badges: user.badges },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to start course' });
    }
});

router.post('/progress', async (req, res) => {
    try {
        const { courseTitle, stepIndex = 1 } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const course = req.user.inProgressCourses?.find((item) => item.title === courseTitle);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found in progress' });
        }

        const normalizedStep = Math.max(1, Number(stepIndex) || 1);
        course.lastViewedStep = Math.max(course.lastViewedStep || 0, normalizedStep);
        course.completedSteps = Math.min(course.totalSteps || 3, Math.max(course.completedSteps || 0, normalizedStep));
        course.status = course.completedSteps >= (course.totalSteps || 3) ? 'ready_to_complete' : 'in_progress';

        await req.user.save();
        res.json({ success: true, course });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update course progress' });
    }
});

router.post('/complete', async (req, res) => {
    try {
        const { courseTitle } = req.body;
        if (!courseTitle) {
            return res.status(400).json({ success: false, message: 'Course title is required' });
        }

        const user = req.user;
        const index = user.inProgressCourses?.findIndex((course) => course.title === courseTitle);
        if (index === -1 || index === undefined) {
            return res.status(400).json({ success: false, message: 'Course not found in progress' });
        }

        const course = user.inProgressCourses[index].toObject();
        if ((course.completedSteps || 0) < (course.totalSteps || 1)) {
            return res.status(400).json({
                success: false,
                message: 'Finish the course content before marking it complete',
            });
        }

        user.inProgressCourses.splice(index, 1);

        if (!user.completedCourses) user.completedCourses = [];
        user.completedCourses.push({ ...course, completedAt: new Date() });

        user.addBadge({ id: 'achiever', name: 'Goal Achiever', icon: 'ðŸ†' });
        user.addXP(40);
        await user.save();

        const latestAnalysis = await CVAnalysis.findOne({ user: user._id }).sort({ createdAt: -1 });
        if (latestAnalysis && course.skill) {
            latestAnalysis.extractedData = latestAnalysis.extractedData || {};
            latestAnalysis.extractedData.skills = Array.isArray(latestAnalysis.extractedData.skills)
                ? latestAnalysis.extractedData.skills
                : [];

            if (!latestAnalysis.extractedData.skills.some((skill) => String(skill).toLowerCase() === String(course.skill).toLowerCase())) {
                latestAnalysis.extractedData.skills.push(course.skill);
            }

            latestAnalysis.enhancedCV = latestAnalysis.enhancedCV || {};
            latestAnalysis.enhancedCV.skills = latestAnalysis.enhancedCV.skills || { core: [], additional: [], suggested: [] };
            latestAnalysis.enhancedCV.skills.additional = Array.isArray(latestAnalysis.enhancedCV.skills.additional)
                ? latestAnalysis.enhancedCV.skills.additional
                : [];
            if (!latestAnalysis.enhancedCV.skills.additional.some((skill) => String(skill).toLowerCase() === String(course.skill).toLowerCase())) {
                latestAnalysis.enhancedCV.skills.additional.push(course.skill);
            }

            latestAnalysis.scores = latestAnalysis.scores || {};
            latestAnalysis.scores.ats = Math.min(99, Number(latestAnalysis.scores.ats || 0) + 2);
            latestAnalysis.scores.careerReadiness = Math.min(99, Number(latestAnalysis.scores.careerReadiness || 0) + 2);
            await latestAnalysis.save();
        }

        await notifyRecruitersAboutCompletedStep(user, courseTitle, course.skill);

        res.json({
            success: true,
            message: `Completed: ${courseTitle}`,
            user: { xp: user.xp, level: user.level, badges: user.badges },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to complete course' });
    }
});

router.get('/progress', async (req, res) => {
    try {
        res.json({
            success: true,
            inProgress: req.user.inProgressCourses || [],
            completed: req.user.completedCourses || [],
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch progress' });
    }
});

// ============================================================================
// LEARNING PATHS (skill-gap driven, Ollama-powered)
// ============================================================================
// Flow per skill:
//   1. GET  /paths               → list of {gap, path?} pairs for this user
//   2. POST /suggest-courses     → Ollama returns 4–5 {title, platform}
//   3. POST /select-course       → user picks one (or pastes a URL);
//                                  Ollama then generates a checklist for that
//                                  specific course; saved to MongoDB
//   4. PATCH /checklist/:skillId → tick a topic; readinessPercent recomputed
// ============================================================================

// GET /api/learning/paths
// Returns the user's most recent CV analysis's skill gaps, paired with any
// stored LearningPath for that skill (if one exists yet).
router.get('/paths', async (req, res) => {
    try {
        const [latestAnalysis, storedPaths] = await Promise.all([
            CVAnalysis.findOne({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
            LearningPath.find({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
        ]);

        const gaps = flattenSkillGaps(latestAnalysis?.skillGaps);
        const pathByKey = new Map(storedPaths.map((p) => [p.skill.toLowerCase(), p]));

        // For each gap, pair with its stored path (if any). Then surface any
        // standalone paths the user created for skills NOT in their gaps —
        // we don't want to lose them just because the gap list changed.
        const items = gaps.map((gap) => ({
            skill: gap.skill,
            category: gap.category,
            impact: gap.impact,
            description: gap.description,
            path: pathByKey.get(gap.skill.toLowerCase()) || null,
        }));
        const usedKeys = new Set(gaps.map((g) => g.skill.toLowerCase()));
        for (const p of storedPaths) {
            if (!usedKeys.has(p.skill.toLowerCase())) {
                items.push({
                    skill: p.skill,
                    category: p.category || 'manual',
                    impact: p.impact || 0,
                    description: '',
                    path: p,
                });
            }
        }

        // Aggregate readiness: average over paths that have a selected course.
        const active = storedPaths.filter((p) => p.selectedCourse);
        const totalReadiness = active.length
            ? Math.round(active.reduce((sum, p) => sum + (p.readinessPercent || 0), 0) / active.length)
            : 0;

        res.json({
            success: true,
            platforms: SUPPORTED_PLATFORMS,
            totalReadiness,
            items,
        });
    } catch (error) {
        console.error('Failed to load learning paths:', error);
        res.status(500).json({ success: false, message: 'Failed to load learning paths' });
    }
});

// POST /api/learning/suggest-courses
// Body: { skill }
// Calls Ollama and returns { suggestions: [{ title, platform }] } — NO URLs.
router.post('/suggest-courses', async (req, res) => {
    try {
        const skill = String(req.body?.skill || '').trim();
        if (!skill) {
            return res.status(400).json({ success: false, message: 'skill is required' });
        }
        const suggestions = await suggestCoursesForSkill(skill);

        // Cache the latest suggestions on the path doc (upsert). Doesn't commit
        // the user to anything — that happens in /select-course.
        await LearningPath.findOneAndUpdate(
            { user: req.user._id, skill },
            { $set: { suggestions }, $setOnInsert: { user: req.user._id, skill } },
            { upsert: true, new: true, setDefaultsOnInsert: true },
        );

        return res.json({ success: true, skill, suggestions });
    } catch (error) {
        return ollamaErrorResponse(res, error, 'Failed to suggest courses');
    }
});

// POST /api/learning/select-course
// Body: { skill, course: { title, platform, url? }, category?, impact?, regenerate? }
// Saves the chosen course AND asks Ollama for a 6–10 topic checklist derived
// from that specific course. If a checklist already exists for this skill and
// `regenerate` is not true, the existing one is preserved (avoids accidental
// progress wipes).
router.post('/select-course', async (req, res) => {
    try {
        const skill = String(req.body?.skill || '').trim();
        const course = req.body?.course || {};
        const title = String(course.title || '').trim();
        const platform = String(course.platform || '').trim();
        const url = String(course.url || '').trim();
        const regenerate = req.body?.regenerate === true;
        const category = ['critical', 'improvement', 'competitive', 'manual'].includes(req.body?.category)
            ? req.body.category : 'manual';
        const impact = Number.isFinite(req.body?.impact) ? Number(req.body.impact) : 0;

        if (!skill) return res.status(400).json({ success: false, message: 'skill is required' });
        if (!title || !platform) {
            return res.status(400).json({ success: false, message: 'course.title and course.platform are required' });
        }

        const existing = await LearningPath.findOne({ user: req.user._id, skill });
        const courseChanged = !existing?.selectedCourse
            || existing.selectedCourse.title !== title
            || existing.selectedCourse.platform !== platform;

        // Decide whether to (re)generate the checklist. Re-generate when the
        // course changed OR the caller explicitly asked to. Otherwise keep
        // existing progress.
        const shouldRegenerate = !existing?.checklist?.length || courseChanged || regenerate;

        let checklist = existing?.checklist || [];
        let aiError = null;
        if (shouldRegenerate) {
            try {
                checklist = await generateChecklistForCourse(title, platform);
            } catch (err) {
                // Persist the course selection even if Ollama failed — the user
                // can retry checklist generation separately. Surface the error.
                aiError = err;
                checklist = [];
            }
        }

        const selectedCourse = { title, platform, url: url || '', selectedAt: new Date() };
        // When the user picks a DIFFERENT course (or regenerates), reset the
        // completion milestone so the new course gets its own fresh start.
        // The previously-completed course stays on user.completedCourses — that
        // record is earned and shouldn't disappear just because they moved on.
        const setUpdate = { selectedCourse, checklist, category, impact };
        if (courseChanged || regenerate) {
            setUpdate.completedAt = null;
        }
        const path = await LearningPath.findOneAndUpdate(
            { user: req.user._id, skill },
            { $set: setUpdate, $setOnInsert: { user: req.user._id, skill } },
            { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        path.recomputeReadiness();
        await path.save();

        if (aiError) {
            return res.status(503).json({
                success: false,
                message: aiError instanceof OllamaUnavailableError
                    ? aiError.message
                    : 'Course saved, but the checklist could not be generated right now.',
                ollama: true,
                path,
            });
        }

        return res.json({ success: true, path });
    } catch (error) {
        return ollamaErrorResponse(res, error, 'Failed to select course');
    }
});

// POST /api/learning/regenerate-checklist
// Body: { skill }
// Used by the UI when the selection-time generation failed and the user
// retries, OR when the user explicitly wants a fresh checklist for the same
// course. Skill must already have a selectedCourse.
router.post('/regenerate-checklist', async (req, res) => {
    try {
        const skill = String(req.body?.skill || '').trim();
        if (!skill) return res.status(400).json({ success: false, message: 'skill is required' });
        const path = await LearningPath.findOne({ user: req.user._id, skill });
        if (!path || !path.selectedCourse) {
            return res.status(404).json({ success: false, message: 'No selected course for this skill yet.' });
        }
        const checklist = await generateChecklistForCourse(path.selectedCourse.title, path.selectedCourse.platform);
        path.checklist = checklist;
        // Explicit regeneration resets the milestone so the new checklist counts
        // from zero again. The earned course stays on user.completedCourses.
        path.completedAt = null;
        path.recomputeReadiness();
        await path.save();
        return res.json({ success: true, path });
    } catch (error) {
        return ollamaErrorResponse(res, error, 'Failed to regenerate checklist');
    }
});

// PATCH /api/learning/checklist/:pathId
// Body: { topicId, completed }
// Toggles ONE topic, recomputes readinessPercent, returns the updated path.
// When readiness FIRST hits 100, this is also where we record the milestone:
// push the course onto user.completedCourses (so the Growth Tracking page
// counts it automatically), award a +40 XP bonus + "Course Finisher" badge.
// The completion is one-way — un-checking a topic later won't un-complete.
router.patch('/checklist/:pathId', async (req, res) => {
    try {
        const { pathId } = req.params;
        const topicId = String(req.body?.topicId || '').trim();
        const completed = !!req.body?.completed;
        if (!topicId) return res.status(400).json({ success: false, message: 'topicId is required' });

        const path = await LearningPath.findOne({ _id: pathId, user: req.user._id });
        if (!path) return res.status(404).json({ success: false, message: 'Learning path not found' });
        const topic = path.checklist.find((t) => t.id === topicId);
        if (!topic) return res.status(404).json({ success: false, message: 'Topic not found in checklist' });

        topic.completed = completed;
        path.recomputeReadiness();

        // Per-topic XP nudge (skipped on uncheck so users can't farm XP by toggling).
        let xpAwarded = 0;
        if (completed) {
            req.user.addXP(2);
            xpAwarded += 2;
        }

        // Milestone: first time this path's readiness reaches 100. Push the
        // course to user.completedCourses (Growth Tracking reads from there),
        // award a one-time XP bonus + badge, and stamp completedAt on the path.
        let justCompleted = false;
        if (path.readinessPercent === 100 && !path.completedAt && path.selectedCourse) {
            path.completedAt = new Date();
            justCompleted = true;

            const courseTitle = path.selectedCourse.title;
            const alreadyTracked = (req.user.completedCourses || [])
                .some((c) => c.title === courseTitle);
            if (!alreadyTracked) {
                req.user.completedCourses = req.user.completedCourses || [];
                req.user.completedCourses.push({
                    title: courseTitle,
                    skill: path.skill,
                    startedAt: path.createdAt || new Date(),
                    completedAt: path.completedAt,
                });
                // Also remove a parallel in-progress entry if one exists (from
                // the older /start route) so the same course isn't in both lists.
                req.user.inProgressCourses = (req.user.inProgressCourses || [])
                    .filter((c) => c.title !== courseTitle);
            }

            req.user.addXP(40);                                  // milestone bonus
            req.user.addBadge({ id: 'course_finisher', name: 'Course Finisher', icon: '🏁' });
            xpAwarded += 40;
        }

        await path.save();
        await req.user.save().catch(() => {});

        return res.json({
            success: true,
            path,
            justCompleted,
            xpAwarded,
            user: { xp: req.user.xp, level: req.user.level, badges: req.user.badges },
        });
    } catch (error) {
        console.error('Toggle checklist topic failed:', error);
        return res.status(500).json({ success: false, message: 'Failed to update checklist' });
    }
});

export default router;
