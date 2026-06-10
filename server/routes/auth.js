import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import PendingSignup from '../models/PendingSignup.js';
import { generateToken, protect } from '../middleware/auth.js';
import { generateOTP, sendVerificationEmail } from '../services/emailService.js';

const router = Router();

// Stricter limiter for recovery / OTP-resend endpoints — small numeric search space
// means we need much tighter limits than ordinary auth routes.
const recoveryLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,
    message: { success: false, message: 'Too many recovery attempts. Try again in an hour.' },
    standardHeaders: true,
    legacyHeaders: false,
});
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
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

function cookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    };
}

function sanitizeQuestions(rawQuestions = []) {
    if (!Array.isArray(rawQuestions)) return [];
    return rawQuestions
        .map(item => ({
            question: typeof item?.question === 'string' ? item.question.trim() : '',
            answer: typeof item?.answer === 'string' ? item.answer.trim() : '',
        }))
        .filter(item => item.question && item.answer);
}

function isValidRecoverySet(questions) {
    if (!Array.isArray(questions) || questions.length < 3) return false;
    const uniqueQuestions = new Set(questions.map(q => q.question));
    return uniqueQuestions.size >= 3 && questions.every(q => RECOVERY_QUESTIONS.includes(q.question) && q.answer);
}

function userPayload(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyName: user.companyName,
        phone: user.phone || '',
        location: user.location || '',
        linkedin: user.linkedin || '',
        github: user.github || '',
        portfolio: user.portfolio || '',
        avatar: user.avatar || '',
        selectedCareerTrack: user.selectedCareerTrack,
        onboardingComplete: user.onboardingComplete,
        xp: user.xp,
        level: user.level,
        badges: user.badges,
        subscription: user.subscription,
        settings: user.settings,
        manualSkills: user.manualSkills || [],
        hasRecoveryQuestions: user.hasRecoveryQuestions || false,
    };
}

function generateSignupToken(email) {
    return jwt.sign({ email, type: 'signup_verification' }, process.env.JWT_SECRET, { expiresIn: '10m' });
}

function verifySignupToken(token) {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'signup_verification' || !decoded.email) {
        throw new Error('Invalid signup token');
    }
    return decoded.email;
}

function normalizeClientUrl(candidate) {
    if (!candidate) return null;
    try {
        const parsed = new URL(candidate);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
            return null;
        }

        const configuredOrigin = process.env.CLIENT_URL ? new URL(process.env.CLIENT_URL).origin : null;
        if (configuredOrigin && parsed.origin === configuredOrigin) {
            return parsed.origin;
        }

        if (
            process.env.NODE_ENV !== 'production' &&
            ['127.0.0.1', 'localhost'].includes(parsed.hostname) &&
            parsed.port === '5173'
        ) {
            return parsed.origin;
        }

        return null;
    } catch {
        return null;
    }
}

function getClientUrl(req) {
    return (
        normalizeClientUrl(req.get('origin')) ||
        normalizeClientUrl(req.get('referer')) ||
        normalizeClientUrl(process.env.CLIENT_URL) ||
        `${req.protocol}://127.0.0.1:5173`
    );
}

function getGoogleRedirectUri(req) {
    if (process.env.GOOGLE_REDIRECT_URI) {
        return process.env.GOOGLE_REDIRECT_URI;
    }
    return `${req.protocol}://${req.get('host')}/api/auth/google/callback`;
}

function createGoogleState(role = 'user', clientUrl = '') {
    const cleanedRole = role === 'recruiter' ? 'recruiter' : 'user';
    const normalizedClientUrl = normalizeClientUrl(clientUrl);
    return jwt.sign(
        { type: 'google_oauth_state', role: cleanedRole, clientUrl: normalizedClientUrl || undefined },
        process.env.JWT_SECRET,
        { expiresIn: '10m' }
    );
}

function parseGoogleState(state) {
    const decoded = jwt.verify(state, process.env.JWT_SECRET);
    if (decoded.type !== 'google_oauth_state') {
        throw new Error('Invalid Google OAuth state');
    }
    return {
        role: decoded.role === 'recruiter' ? 'recruiter' : 'user',
        clientUrl: normalizeClientUrl(decoded.clientUrl),
    };
}

async function authenticateGoogleUser(idToken, role = 'user') {
    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.email) {
        throw new Error('Google account email is unavailable');
    }

    const email = payload.email.toLowerCase();
    const googleId = payload.sub;
    let user = await User.findOne({ email }).select('+securityQuestions');
    const isNewUser = !user;

    if (!user) {
        user = await User.create({
            name: payload.name || email.split('@')[0],
            email,
            role: role === 'recruiter' ? 'recruiter' : 'user',
            googleId,
            avatar: payload.picture || '',
            isEmailVerified: true,
            hasRecoveryQuestions: false,
        });
    } else {
        if (!user.googleId) user.googleId = googleId;
        if (!user.avatar && payload.picture) user.avatar = payload.picture;
        user.isEmailVerified = true;
        await user.save();
    }

    const token = generateToken(user._id);
    return { token, user, isNewUser };
}

function redirectWithGoogleError(res, req, message) {
    const redirectUrl = new URL('/auth', getClientUrl(req));
    redirectUrl.searchParams.set('google_error', message);
    res.redirect(redirectUrl.toString());
}

router.get('/recovery-questions/options', (_req, res) => {
    res.json({ success: true, questions: RECOVERY_QUESTIONS });
});

router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role, companyName } = req.body;
        const cleanedName = typeof name === 'string' ? name.trim() : '';
        const cleanedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const cleanedRole = role === 'recruiter' ? 'recruiter' : 'user';
        const cleanedCompanyName = typeof companyName === 'string' ? companyName.trim() : '';

        if (!cleanedName || !cleanedEmail || !password) {
            return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
        }
        if (!/^\S+@\S+\.\S+$/.test(cleanedEmail)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
        }
        if (!passwordRule.test(password)) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 8 characters, a capital letter, a special symbol and a number',
            });
        }
        const existingUser = await User.findOne({ email: cleanedEmail });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }

        const code = generateOTP();
        const expires = new Date(Date.now() + 10 * 60 * 1000);

        await PendingSignup.findOneAndUpdate(
            { email: cleanedEmail },
            {
                name: cleanedName,
                email: cleanedEmail,
                password,
                role: cleanedRole,
                companyName: cleanedCompanyName,
                securityQuestions: [],
                emailVerificationCode: code,
                emailVerificationExpires: expires,
            },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );

        const emailResult = await sendVerificationEmail(cleanedEmail, cleanedName, code);
        if (!emailResult.success) {
            return res.status(500).json({ success: false, message: emailResult.message || 'Failed to send email' });
        }

        res.status(201).json({
            success: true,
            requiresVerification: true,
            message: 'Verification code sent to your email',
            email: cleanedEmail,
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ success: false, message: 'Server error during registration' });
    }
});

router.post('/verify-email', async (req, res) => {
    try {
        const { email, code } = req.body;
        const cleanedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const cleanedCode = typeof code === 'string' ? code.trim() : '';

        const pending = await PendingSignup.findOne({ email: cleanedEmail }).select('+password +securityQuestions +emailVerificationCode');
        if (!pending) {
            return res.status(404).json({ success: false, message: 'No pending signup found for this email' });
        }
        if (pending.emailVerificationExpires < new Date()) {
            return res.status(400).json({ success: false, message: 'Verification code expired. Please sign up again.' });
        }
        if (pending.emailVerificationCode !== cleanedCode) {
            return res.status(400).json({ success: false, message: 'Invalid verification code' });
        }

        let user = await User.findOne({ email: cleanedEmail }).select('+securityQuestions');
        if (!user) {
            user = new User({
                name: pending.name,
                email: pending.email,
                password: pending.password,
                role: pending.role,
                companyName: pending.companyName,
                isEmailVerified: true,
                hasRecoveryQuestions: false,
            });
            await user.save();
        } else {
            user.isEmailVerified = true;
            await user.save();
        }

        await PendingSignup.deleteOne({ _id: pending._id });

        const token = generateToken(user._id);
        res.cookie('token', token, cookieOptions());
        res.json({
            success: true,
            token,
            user: userPayload(user),
            message: 'Email verified successfully.',
        });
    } catch (error) {
        console.error('Verify email error:', error);
        res.status(500).json({ success: false, message: 'Server error during email verification' });
    }
});

router.post('/complete-signup', async (req, res) => {
    try {
        const { signupToken, recoveryQuestions = [] } = req.body;
        const cleanedEmail = verifySignupToken(signupToken);
        const questions = sanitizeQuestions(recoveryQuestions);

        if (!isValidRecoverySet(questions)) {
            return res.status(400).json({ success: false, message: 'Please choose and answer at least 3 security questions' });
        }

        const pending = await PendingSignup.findOne({ email: cleanedEmail }).select('+password');
        if (!pending) {
            return res.status(404).json({ success: false, message: 'No pending signup found for this email' });
        }
        if (pending.emailVerificationExpires < new Date()) {
            return res.status(400).json({ success: false, message: 'Sign-up session expired. Please sign up again.' });
        }

        const existingUser = await User.findOne({ email: cleanedEmail });
        if (existingUser) {
            await PendingSignup.deleteOne({ _id: pending._id });
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }

        const user = new User({
            name: pending.name,
            email: pending.email,
            password: pending.password,
            role: pending.role,
            companyName: pending.companyName,
            isEmailVerified: true,
        });
        await user.setSecurityQuestions(questions);
        await user.save();
        await PendingSignup.deleteOne({ _id: pending._id });

        const token = generateToken(user._id);
        res.cookie('token', token, cookieOptions());
        res.status(201).json({ success: true, token, user: userPayload(user) });
    } catch (error) {
        console.error('Complete signup error:', error);
        res.status(400).json({ success: false, message: 'Unable to complete sign-up. Please verify your email again.' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const cleanedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

        const pending = await PendingSignup.findOne({ email: cleanedEmail });
        if (pending) {
            return res.status(403).json({
                success: false,
                requiresVerification: true,
                message: 'Please verify your email before signing in',
                email: cleanedEmail,
            });
        }

        const user = await User.findOne({ email: cleanedEmail }).select('+password');
        if (!user) {
            return res.status(401).json({ success: false, message: 'Incorrect username or password' });
        }
        if (!user.isEmailVerified) {
            return res.status(403).json({
                success: false,
                requiresVerification: true,
                message: 'Please verify your email before signing in',
                email: cleanedEmail,
            });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Incorrect username or password' });
        }

        const token = generateToken(user._id);
        res.cookie('token', token, cookieOptions());
        res.json({ success: true, token, user: userPayload(user) });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
});

router.post('/google', async (req, res) => {
    try {
        const { credential, role = 'user' } = req.body;
        if (!credential) {
            return res.status(400).json({ success: false, message: 'Missing Google credential' });
        }

        const { token, user, isNewUser } = await authenticateGoogleUser(credential, role);
        res.cookie('token', token, cookieOptions());
        res.json({ success: true, token, user: userPayload(user), isNewUser });
    } catch (error) {
        console.error('Google auth error:', error);
        res.status(500).json({ success: false, message: 'Google sign-in failed' });
    }
});

router.post('/google/code', async (req, res) => {
    try {
        const { code, role = 'user' } = req.body;
        if (!code) {
            return res.status(400).json({ success: false, message: 'Missing Google authorization code' });
        }

        const { tokens } = await googleClient.getToken({
            code,
            redirect_uri: 'postmessage',
        });

        if (!tokens?.id_token) {
            return res.status(400).json({ success: false, message: 'Google sign-in did not return an ID token' });
        }

        const { token, user, isNewUser } = await authenticateGoogleUser(tokens.id_token, role);
        res.cookie('token', token, cookieOptions());
        res.json({ success: true, token, user: userPayload(user), isNewUser });
    } catch (error) {
        console.error('Google auth code error:', error);
        res.status(500).json({ success: false, message: 'Google sign-in failed' });
    }
});

router.get('/google/start', (req, res) => {
    try {
        if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
            return res.status(500).json({ success: false, message: 'Google OAuth is not configured on the server' });
        }

        const role = req.query.role === 'recruiter' ? 'recruiter' : 'user';
        const authUrl = googleClient.generateAuthUrl({
            access_type: 'offline',
            prompt: 'select_account',
            scope: ['openid', 'email', 'profile'],
            redirect_uri: getGoogleRedirectUri(req),
            state: createGoogleState(role, getClientUrl(req)),
        });

        res.redirect(authUrl);
    } catch (error) {
        console.error('Google OAuth start error:', error);
        redirectWithGoogleError(res, req, 'Google sign-in could not be started.');
    }
});

router.get('/google/callback', async (req, res) => {
    try {
        const { code, state, error } = req.query;

        if (error) {
            return redirectWithGoogleError(res, req, 'Google sign-in was cancelled.');
        }
        if (!code || !state) {
            return redirectWithGoogleError(res, req, 'Google sign-in did not return the required authorization data.');
        }

        const { role, clientUrl } = parseGoogleState(state);
        const redirectUri = getGoogleRedirectUri(req);
        const { tokens } = await googleClient.getToken({ code, redirect_uri: redirectUri });

        if (!tokens?.id_token) {
            return redirectWithGoogleError(res, req, 'Google sign-in did not return an ID token.');
        }

        const { token, user, isNewUser } = await authenticateGoogleUser(tokens.id_token, role);
        res.cookie('token', token, cookieOptions());

        // Pass the JWT back via the URL fragment (#), not the query string.
        // Fragments are NEVER sent to servers — they don't appear in access logs,
        // Referer headers, or proxy logs — so this avoids the leak risks of the
        // old `?token=...` redirect. The frontend reads it from window.location.hash
        // and immediately strips it from history.
        const redirectUrl = new URL('/auth', clientUrl || getClientUrl(req));
        redirectUrl.searchParams.set('google_auth', 'success');
        if (isNewUser) {
            redirectUrl.searchParams.set('isNewUser', 'true');
        }
        redirectUrl.hash = `token=${encodeURIComponent(token)}`;

        res.redirect(redirectUrl.toString());
    } catch (error) {
        console.error('Google OAuth callback error:', error);
        redirectWithGoogleError(res, req, 'Google sign-in failed. Please try again.');
    }
});

router.post('/forgot-password/questions', recoveryLimiter, async (req, res) => {
    try {
        const { email } = req.body;
        const cleanedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const user = await User.findOne({ email: cleanedEmail }).select('+securityQuestions');
        // If the account is missing OR doesn't have recovery questions, return a generic
        // "no recovery available" response so we don't leak account existence.
        if (!user || !user.hasRecoveryQuestions || user.securityQuestions.length < 3) {
            return res.status(200).json({
                success: false,
                message: 'If recovery is available for this email, the security questions will be shown.',
            });
        }
        res.json({
            success: true,
            questions: user.securityQuestions.map(item => item.question),
        });
    } catch (error) {
        console.error('Forgot password questions error:', error);
        res.status(500).json({ success: false, message: 'Failed to load recovery questions' });
    }
});

router.post('/forgot-password/reset', recoveryLimiter, async (req, res) => {
    try {
        const { email, answers = [], newPassword } = req.body;
        const cleanedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const user = await User.findOne({ email: cleanedEmail }).select('+securityQuestions +password');
        if (!user) {
            return res.status(400).json({ success: false, message: 'Unable to reset password with the provided answers' });
        }
        if (!passwordRule.test(newPassword || '')) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 8 characters, a capital letter, a special symbol and a number',
            });
        }

        const ok = await user.verifySecurityAnswers(answers);
        if (!ok) {
            return res.status(400).json({ success: false, message: 'Unable to reset password with the provided answers' });
        }

        user.password = newPassword;
        await user.save();
        res.json({ success: true, message: 'Password reset successfully' });
    } catch (error) {
        console.error('Forgot password reset error:', error);
        res.status(500).json({ success: false, message: 'Failed to reset password' });
    }
});

router.post('/logout', (_req, res) => {
    res.cookie('token', '', { httpOnly: true, expires: new Date(0) });
    res.json({ success: true, message: 'Logged out' });
});

router.get('/me', protect, async (req, res) => {
    try {
        res.json({ success: true, user: userPayload(req.user) });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// POST /api/auth/setup-recovery — Existing users set up security questions post-login
router.post('/setup-recovery', protect, async (req, res) => {
    try {
        const { recoveryQuestions = [] } = req.body;
        const questions = sanitizeQuestions(recoveryQuestions);
        if (!isValidRecoverySet(questions)) {
            return res.status(400).json({ success: false, message: 'Please choose and answer at least 3 security questions' });
        }

        const user = await User.findById(req.user._id).select('+securityQuestions');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        await user.setSecurityQuestions(questions);
        await user.save();

        res.json({ success: true, user: userPayload(user) });
    } catch (error) {
        console.error('Setup recovery error:', error);
        res.status(500).json({ success: false, message: 'Failed to set up security questions' });
    }
});

// POST /api/auth/resend-otp — Resend verification code
router.post('/security-questions', protect, async (req, res) => {
    try {
        const { recoveryQuestions = [], securityQuestions = [] } = req.body;
        const source = Array.isArray(securityQuestions) && securityQuestions.length ? securityQuestions : recoveryQuestions;
        const questions = sanitizeQuestions(source);
        if (!isValidRecoverySet(questions)) {
            return res.status(400).json({ success: false, message: 'Please choose and answer at least 3 security questions' });
        }

        const user = await User.findById(req.user._id).select('+securityQuestions');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        await user.setSecurityQuestions(questions);
        await user.save();

        res.json({ success: true, user: userPayload(user) });
    } catch (error) {
        console.error('Security questions alias error:', error);
        res.status(500).json({ success: false, message: 'Failed to save security questions' });
    }
});

router.post('/resend-otp', recoveryLimiter, async (req, res) => {
    try {
        const { email } = req.body;
        const cleanedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

        const pending = await PendingSignup.findOne({ email: cleanedEmail });
        if (!pending) {
            return res.status(404).json({ success: false, message: 'No pending signup found' });
        }

        const code = generateOTP();
        const expires = new Date(Date.now() + 10 * 60 * 1000);

        pending.emailVerificationCode = code;
        pending.emailVerificationExpires = expires;
        await pending.save();

        const emailResult = await sendVerificationEmail(cleanedEmail, pending.name, code);
        if (!emailResult.success) {
            return res.status(500).json({ success: false, message: emailResult.message || 'Failed to send email' });
        }

        res.json({ success: true, message: 'New verification code sent' });
    } catch (error) {
        console.error('Resend OTP error:', error);
        res.status(500).json({ success: false, message: 'Failed to resend code' });
    }
});

export default router;
