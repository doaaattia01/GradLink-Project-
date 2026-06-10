import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
        throw new Error('JWT_SECRET is missing or too short (must be >= 32 chars). Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
    }
    return secret;
}

// Protect routes — require valid JWT
export const protect = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }
        else if (req.cookies?.token) {
            token = req.cookies.token;
        }

        if (!token) {
            return res.status(401).json({ success: false, message: 'Not authorized — no token' });
        }

        const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({ success: false, message: 'User not found' });
        }

        if (user.isBanned) {
            return res.status(403).json({ success: false, message: 'Account has been suspended' });
        }

        // Best-effort last-active timestamp — don't block the request and don't trigger schema validators.
        User.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } }).catch(() => {});

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({ success: false, message: 'Not authorized — invalid token' });
    }
};

export const adminOnly = (req, res, next) => {
    if (!['admin', 'super_admin'].includes(req.user?.role)) {
        return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    next();
};

export const superAdminOnly = (req, res, next) => {
    if (req.user?.role !== 'super_admin') {
        return res.status(403).json({ success: false, message: 'Super admin access required' });
    }
    next();
};

export const recruiterOnly = (req, res, next) => {
    if (req.user?.role !== 'recruiter') {
        return res.status(403).json({ success: false, message: 'Recruiter access required' });
    }
    next();
};

export const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
        return res.status(403).json({
            success: false,
            message: `Requires one of: ${roles.join(', ')}`,
        });
    }
    next();
};

export const generateToken = (userId) => {
    return jwt.sign({ id: userId }, getJwtSecret(), {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRE || '2h',
    });
};
