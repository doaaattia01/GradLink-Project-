import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

import connectDB from './config/db.js';
import { protect, adminOnly, requireRole } from './middleware/auth.js';

// Route imports
import authRoutes from './routes/auth.js';
import cvRoutes from './routes/cv.js';
import settingsRoutes from './routes/settings.js';
import chatRoutes from './routes/chat.js';
import learningRoutes from './routes/learning.js';
import growthRoutes from './routes/growth.js';
import jobsRoutes from './routes/jobs.js';
import interviewRoutes from './routes/interview.js';
import recruiterAgentRoutes from './routes/recruiterAgent.js';
import notificationsRoutes from './routes/notifications.js';
import communityRoutes from './routes/community.js';
import adminRoutes from './routes/admin.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ===== MIDDLEWARE =====
// Helmet with a baseline CSP. Tighten further if you fully control all third-party script sources.
app.use(helmet({
    contentSecurityPolicy: {
        useDefaults: true,
        directives: {
            "default-src": ["'self'"],
            "script-src": ["'self'", "https://accounts.google.com", "https://apis.google.com"],
            "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
            "img-src": ["'self'", "data:", "blob:", "https:"],
            "connect-src": ["'self'", "https://accounts.google.com", "https://www.googleapis.com"],
            "frame-src": ["'self'", "https://accounts.google.com"],
            "object-src": ["'none'"],
            "base-uri": ["'self'"],
            "form-action": ["'self'"],
            "frame-ancestors": ["'self'"],
        },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'no-referrer' },
}));

// CORS — allow only whitelisted origins. Browsers always send Origin for cross-origin requests;
// requests without Origin (curl, Postman, native mobile) bypass CORS at the browser level anyway,
// so we accept them here but the JWT/auth layer still enforces access.
const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : [process.env.CLIENT_URL || 'http://localhost:5173'];

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Prevent NoSQL injection — sanitize req.body and req.params
// (Express 5 makes req.query a read-only getter, so we skip it to avoid errors)
app.use((req, res, next) => {
    const sanitize = (obj) => {
        if (obj && typeof obj === 'object') {
            Object.keys(obj).forEach(key => {
                if (key.startsWith('$') || key.includes('.')) {
                    delete obj[key];
                } else if (typeof obj[key] === 'object') {
                    sanitize(obj[key]);
                }
            });
        }
    };
    sanitize(req.body);
    sanitize(req.params);
    next();
});

if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev'));
}

// ===== RATE LIMITING =====
// Triggering restart for latest API key
// General API limit
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    message: { success: false, message: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Strict limit for auth routes (prevent brute-force)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: { success: false, message: 'Too many login attempts, please try again in 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Very strict limit for password-recovery / OTP flows
const recoveryLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,
    message: { success: false, message: 'Too many password recovery attempts. Try again in an hour.' },
    standardHeaders: true,
    legacyHeaders: false,
});
// Expose to auth router so individual recovery routes can opt in
app.set('recoveryLimiter', recoveryLimiter);

// AI/CV routes (prevent API quota abuse)
const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { success: false, message: 'AI request limit reached. Please try again in 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use('/api', generalLimiter);

// ===== ROUTES =====

// Public routes
app.use('/api/auth', authLimiter, authRoutes);

// Protected routes (require JWT)
app.use('/api/cv', protect, requireRole('user'), cvRoutes);
app.use('/api/settings', protect, settingsRoutes);
app.use('/api/chat', protect, requireRole('user'), aiLimiter, chatRoutes);
app.use('/api/learning', protect, requireRole('user'), learningRoutes);
app.use('/api/growth', protect, requireRole('user'), growthRoutes);
app.use('/api/jobs', protect, jobsRoutes);
app.use('/api/interview', protect, requireRole('user'), aiLimiter, interviewRoutes);
app.use('/api/recruiter-agent', protect, recruiterAgentRoutes);
app.use('/api/notifications', protect, notificationsRoutes);
app.use('/api/community', protect, communityRoutes);
app.use('/api/admin', protect, adminOnly, adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), environment: process.env.NODE_ENV });
});

// Mobile API info — version & capabilities check
app.get('/api/mobile/info', (req, res) => {
    res.json({
        success: true,
        apiVersion: '1.0.0',
        platform: 'GradLink',
        serverTime: new Date().toISOString(),
        features: {
            auth: true,
            cvAnalysis: true,
            jobBoard: true,
            aiInterview: true,
            aiChat: true,
            recruiterAgent: true,
            learning: true,
            gamification: true,
        },
        authMethod: 'Bearer JWT',
        rateLimits: {
            general: '100 req / 15 min',
            auth: '20 req / 15 min',
            ai: '30 req / 15 min',
        },
    });
});

// ===== ERROR HANDLER =====
app.use((err, req, res, next) => {
    console.error('Server error:', err);

    // Multer error
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'File too large. Max 5MB.' });
    }

    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || 'Internal server error',
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ===== START SERVER =====
const startServer = async () => {
    // Connect to MongoDB
    const dbConnection = await connectDB();

    if (!dbConnection) {
        console.log('⚠️  MongoDB not connected — server running in limited mode');
        console.log('   Some features may not work without a database connection');
        console.log('   Make sure MongoDB is running: mongod --dbpath <your-path>');
    }

    app.listen(PORT, () => {
        console.log(`\n🚀 GradLink API Server running on port ${PORT}`);
        console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`   API: http://localhost:${PORT}/api`);
        console.log(`   Health: http://localhost:${PORT}/api/health\n`);
    });
};

startServer();
