import { Router } from 'express';
import User from '../models/User.js';
import CareerTrack from '../models/CareerTrack.js';

const router = Router();
const passwordRule = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const RECOVERY_QUESTIONS = [
    'What is your favorite color?',
    'What was your first pet\'s name?',
    'What city were you born in?',
    'What is your mother\'s maiden name?',
    'What was the name of your first school?',
    'What is your favorite food?',
    'What was your childhood nickname?',
    'What is the name of the street you grew up on?',
    'What was your first car?',
    'What is your favorite movie?',
];

function normalizeManualSkills(skills) {
    if (!Array.isArray(skills)) {
        return { skills: null, error: null };
    }

    const cleanedSkills = [];
    const seen = new Set();

    for (const rawSkill of skills) {
        const skill = String(rawSkill || '').trim().replace(/\s+/g, ' ');
        if (!skill) {
            return { skills: null, error: 'Skills cannot be empty' };
        }

        const key = skill.toLowerCase();
        if (seen.has(key)) {
            return { skills: null, error: `Duplicate skill "${skill}" is not allowed` };
        }

        seen.add(key);
        cleanedSkills.push(skill);
    }

    return { skills: cleanedSkills, error: null };
}

// PUT /api/settings/profile — Update profile
router.put('/profile', async (req, res) => {
    try {
        const {
            name,
            email,
            manualSkills,
            recoveryQuestions,
            securityQuestions,
            companyName,
            phone,
            location,
            linkedin,
            github,
            portfolio,
            avatar,
            recruiterAtsStrictness,
        } = req.body;
        const updates = {};
        if (name) updates.name = name;
        // Changing the primary email is sensitive and bypasses the original verification flow,
        // so we do NOT honor it here. Provide a dedicated /change-email endpoint that
        // re-verifies ownership of the new address before flipping the field.
        if (email && email !== req.user.email) {
            return res.status(400).json({
                success: false,
                message: 'Email cannot be changed from this endpoint. Use the email change flow which requires verification.',
            });
        }
        if (typeof companyName === 'string') updates.companyName = companyName.trim();
        if (typeof phone === 'string') updates.phone = phone.trim();
        if (typeof location === 'string') updates.location = location.trim();
        if (typeof linkedin === 'string') updates.linkedin = linkedin.trim();
        if (typeof github === 'string') updates.github = github.trim();
        if (typeof portfolio === 'string') updates.portfolio = portfolio.trim();
        if (typeof avatar === 'string') updates.avatar = avatar.trim();
        if (['balanced', 'strict', 'flexible'].includes(recruiterAtsStrictness)) {
            updates['settings.recruiterAtsStrictness'] = recruiterAtsStrictness;
        }
        if (Array.isArray(manualSkills)) {
            const { skills, error } = normalizeManualSkills(manualSkills);
            if (error) {
                return res.status(400).json({ success: false, message: error });
            }
            updates.manualSkills = skills;
        }

        const user = await User.findById(req.user._id).select('+securityQuestions');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        Object.assign(user, updates);

        const questionSource = Array.isArray(securityQuestions) ? securityQuestions : recoveryQuestions;
        const cleanedQuestions = Array.isArray(questionSource)
            ? questionSource
                .map(item => ({
                    question: typeof item?.question === 'string' ? item.question.trim() : '',
                    answer: typeof item?.answer === 'string' ? item.answer.trim() : '',
                }))
                .filter(item => item.question && item.answer)
            : [];

        if (cleanedQuestions.length) {
            const uniqueQuestions = new Set(cleanedQuestions.map(q => q.question));
            const validQuestions = cleanedQuestions.every(q => RECOVERY_QUESTIONS.includes(q.question));
            if (cleanedQuestions.length < 3 || uniqueQuestions.size < 3 || !validQuestions) {
                return res.status(400).json({ success: false, message: 'Please choose and answer at least 3 security questions' });
            }
            await user.setSecurityQuestions(cleanedQuestions);
        }

        await user.save();
        const safeUser = user.toJSON();
        delete safeUser.securityQuestions;
        res.json({ success: true, user: safeUser });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ success: false, message: 'Email already in use' });
        }
        res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
});

// PUT /api/settings/career-track — Update career track
router.put('/career-track', async (req, res) => {
    try {
        const { trackId } = req.body;
        const fallbackTracks = [
            'frontend', 'backend', 'fullstack', 'data-analyst', 'data-scientist', 'uiux', 'devops', 'mobile',
        ];
        const track = await CareerTrack.findOne({ id: trackId });
        if (!track && !fallbackTracks.includes(trackId)) {
            return res.status(404).json({ success: false, message: 'Career track not found' });
        }

        req.user.selectedCareerTrack = trackId;
        req.user.onboardingComplete = true;
        await req.user.save();

        res.json({ success: true, careerTrack: track || { id: trackId }, user: req.user });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update career track' });
    }
});

// PUT /api/settings/theme — Toggle theme
router.put('/theme', async (req, res) => {
    try {
        const { theme } = req.body;
        if (!['light', 'dark'].includes(theme)) {
            return res.status(400).json({ success: false, message: 'Invalid theme' });
        }

        req.user.settings.theme = theme;
        await req.user.save();
        res.json({ success: true, theme });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update theme' });
    }
});

// PUT /api/settings/notifications — Update notification preferences
router.put('/notifications', async (req, res) => {
    try {
        const {
            emailNotifications,
            weeklyReport,
            recruiterNotifications,
            applicantNotifications,
        } = req.body;
        if (emailNotifications !== undefined) req.user.settings.emailNotifications = emailNotifications;
        if (weeklyReport !== undefined) req.user.settings.weeklyReport = weeklyReport;
        if (recruiterNotifications && typeof recruiterNotifications === 'object') {
            req.user.settings.recruiterNotifications = {
                ...req.user.settings.recruiterNotifications,
                ...recruiterNotifications,
            };
        }
        if (applicantNotifications && typeof applicantNotifications === 'object') {
            req.user.settings.applicantNotifications = {
                ...req.user.settings.applicantNotifications,
                ...applicantNotifications,
            };
        }
        await req.user.save();
        res.json({ success: true, settings: req.user.settings });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update notifications' });
    }
});

// PUT /api/settings/subscription — DISABLED.
// Subscription tier must only ever change as a side effect of a verified payment-provider
// webhook (e.g. Stripe), or via an admin route guarded by superAdminOnly. Allowing the
// authenticated user to PUT their own tier here was a privilege-escalation hole that let
// any free user upgrade themselves to "premium" indefinitely.
router.put('/subscription', (_req, res) => {
    return res.status(410).json({
        success: false,
        message: 'Subscription changes must be made through the billing flow.',
    });
});

// PUT /api/settings/password — Change password
router.put('/password', async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ success: false, message: 'Both passwords required' });
        }
        if (!passwordRule.test(newPassword)) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 8 characters, a capital letter, a special symbol and a number',
            });
        }

        const user = await User.findById(req.user._id).select('+password');
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect' });
        }

        user.password = newPassword;
        await user.save();
        res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to change password' });
    }
});

// DELETE /api/settings/account — Delete account.
// Requires the user to re-supply their current password (or, for Google-only accounts,
// to confirm their email matches) so a stolen session token alone cannot wipe an account.
router.delete('/account', async (req, res) => {
    try {
        const { currentPassword, confirmEmail } = req.body || {};
        const user = await User.findById(req.user._id).select('+password');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        if (user.password) {
            if (!currentPassword || typeof currentPassword !== 'string') {
                return res.status(400).json({ success: false, message: 'Current password is required to delete this account.' });
            }
            const ok = await user.comparePassword(currentPassword);
            if (!ok) {
                return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
            }
        } else {
            // Google-only / passwordless account — require the user to type their email back
            if (!confirmEmail || String(confirmEmail).trim().toLowerCase() !== user.email) {
                return res.status(400).json({ success: false, message: 'Type your email to confirm account deletion.' });
            }
        }

        await User.findByIdAndDelete(user._id);
        res.cookie('token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', expires: new Date(0) });
        res.json({ success: true, message: 'Account deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete account' });
    }
});

// GET /api/settings/career-tracks — Get all career tracks
router.get('/career-tracks', async (req, res) => {
    try {
        let tracks = await CareerTrack.find({ isActive: true });
        if (!tracks.length) {
            tracks = [
                { id: 'frontend', title: 'Frontend Developer' },
                { id: 'backend', title: 'Backend Developer' },
                { id: 'fullstack', title: 'Full Stack Developer' },
                { id: 'data-analyst', title: 'Data Analyst' },
                { id: 'data-scientist', title: 'Data Scientist' },
                { id: 'uiux', title: 'UI/UX Designer' },
                { id: 'devops', title: 'DevOps Engineer' },
                { id: 'mobile', title: 'Mobile Developer' },
            ];
        }
        res.json({ success: true, tracks });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch career tracks' });
    }
});

export default router;
