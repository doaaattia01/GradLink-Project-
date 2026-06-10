import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const securityQuestionSchema = new mongoose.Schema({
    question: {
        type: String,
        required: true,
        trim: true,
    },
    answerHash: {
        type: String,
        required: true,
    },
}, { _id: false });

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: 100,
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true,
    },
    role: {
        type: String,
        enum: ['user', 'recruiter', 'admin', 'super_admin'],
        default: 'user',
    },
    companyName: {
        type: String,
        trim: true,
        default: '',
    },
    phone: {
        type: String,
        trim: true,
        default: '',
    },
    // Contact fields used on the CV (previously only lived on the per-CV record,
    // which meant they were lost whenever the enhanced CV blob was rebuilt).
    location: {
        type: String,
        trim: true,
        default: '',
    },
    linkedin: {
        type: String,
        trim: true,
        default: '',
    },
    github: {
        type: String,
        trim: true,
        default: '',
    },
    portfolio: {
        type: String,
        trim: true,
        default: '',
    },
    password: {
        type: String,
        required: function () {
            return !this.googleId;
        },
        minlength: 6,
        select: false, // Don't include in queries by default
    },
    avatar: {
        type: String,
        default: '',
    },
    selectedCareerTrack: {
        type: String,
        default: null,
    },
    onboardingComplete: {
        type: Boolean,
        default: false,
    },
    manualSkills: {
        type: [String],
        default: [],
    },
    // Gamification
    xp: { type: Number, default: 0 },
    level: { type: String, default: 'Beginner' },
    badges: [{
        id: String,
        name: String,
        icon: String,
        earnedAt: { type: Date, default: Date.now },
    }],
    // Subscription
    subscription: {
        tier: { type: String, enum: ['free', 'pro', 'premium'], default: 'free' },
        startDate: Date,
        endDate: Date,
        stripeCustomerId: String,
        stripeSubscriptionId: String,
    },
    // Learning
    inProgressCourses: [{
        title: String,
        skill: String,
        totalSteps: { type: Number, default: 3 },
        completedSteps: { type: Number, default: 0 },
        lastViewedStep: { type: Number, default: 0 },
        status: {
            type: String,
            enum: ['in_progress', 'ready_to_complete'],
            default: 'in_progress',
        },
        startedAt: { type: Date, default: Date.now },
    }],
    completedCourses: [{
        title: String,
        skill: String,
        startedAt: Date,
        completedAt: { type: Date, default: Date.now },
    }],
    // Settings
    settings: {
        theme: { type: String, enum: ['light', 'dark'], default: 'light' },
        emailNotifications: { type: Boolean, default: true },
        weeklyReport: { type: Boolean, default: true },
        recruiterNotifications: {
            newApplicationReceived: { type: Boolean, default: true },
            applicantPassedInterview: { type: Boolean, default: true },
            applicantCompletedStep: { type: Boolean, default: true },
        },
        applicantNotifications: {
            shortlisted: { type: Boolean, default: true },
            applicationStatusChange: { type: Boolean, default: true },
        },
        recruiterAtsStrictness: { type: String, enum: ['balanced', 'strict', 'flexible'], default: 'balanced' },
    },
    // Admin & Moderation
    isBanned: { type: Boolean, default: false },
    bannedAt: { type: Date, default: null },
    bannedReason: { type: String, default: '' },
    lastActiveAt: { type: Date, default: Date.now },
    loginCount: { type: Number, default: 0 },
    lastLoginIP: { type: String, default: '' },
    // Email Verification
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationCode: { type: String, default: null },
    emailVerificationExpires: { type: Date, default: null },
    hasRecoveryQuestions: { type: Boolean, default: false },
    securityQuestions: {
        type: [securityQuestionSchema],
        default: [],
        select: false,
    },
}, {
    timestamps: true,
});

// Hash password before saving
userSchema.pre('save', async function () {
    if (!this.isModified('password') || !this.password) return;
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
    if (!this.password) return false;
    return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.setSecurityQuestions = async function (questions = []) {
    const salt = await bcrypt.genSalt(12);
    this.securityQuestions = await Promise.all(
        questions.map(async ({ question, answer }) => ({
            question: question.trim(),
            answerHash: await bcrypt.hash(answer.trim().toLowerCase(), salt),
        }))
    );
    this.hasRecoveryQuestions = this.securityQuestions.length >= 3;
    return this;
};

userSchema.methods.verifySecurityAnswers = async function (answers = []) {
    if (!Array.isArray(this.securityQuestions) || this.securityQuestions.length < 3) return false;
    if (!Array.isArray(answers) || answers.length < 3) return false;

    // Verify every stored answer, even after we've already seen a mismatch, so the
    // response time is constant w.r.t. which answer was wrong. bcrypt.compare on its
    // own is slow but the early-return loop still leaked "which question failed"
    // via timing.
    const results = await Promise.all(this.securityQuestions.map(async (stored) => {
        const provided = answers.find(a => a.question === stored.question);
        const candidate = provided?.answer?.trim()?.toLowerCase();
        if (!candidate) {
            // Still spend ~the same time as a real compare so attackers can't
            // distinguish "missing answer" from "wrong answer".
            await bcrypt.compare('placeholder', stored.answerHash).catch(() => false);
            return false;
        }
        return bcrypt.compare(candidate, stored.answerHash);
    }));

    return results.every(Boolean);
};

// Add XP and level up
userSchema.methods.addXP = function (amount) {
    this.xp += amount;
    if (this.xp >= 500) this.level = 'Market-Competitive';
    else if (this.xp >= 300) this.level = 'Job-Ready';
    else if (this.xp >= 150) this.level = 'Intermediate';
    else this.level = 'Beginner';
    return this;
};

// Add badge (no duplicates)
userSchema.methods.addBadge = function (badge) {
    if (!this.badges.find(b => b.id === badge.id)) {
        this.badges.push({ ...badge, earnedAt: new Date() });
        this.addXP(25);
    }
    return this;
};

// Clean JSON output
userSchema.methods.toJSON = function () {
    const obj = this.toObject();
    delete obj.password;
    delete obj.__v;
    return obj;
};

export default mongoose.model('User', userSchema);
