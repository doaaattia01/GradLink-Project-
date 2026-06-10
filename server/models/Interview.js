import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
    questionNumber: { type: Number, required: true },
    questionText: { type: String, required: true },
    questionType: {
        type: String,
        enum: ['coding', 'scenario', 'design', 'strategy', 'analysis', 'general'],
        default: 'general',
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium',
    },
    userAnswer: { type: String, default: '' },
    score: { type: Number, default: 0, min: 0, max: 100 },
    feedback: { type: String, default: '' },
    strengths: [String],
    weaknesses: [String],
    answeredAt: { type: Date, default: null },
    timeTakenSeconds: { type: Number, default: 0 },
});

const interviewSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    job: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job',
        required: true,
    },
    matchScore: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
    },
    status: {
        type: String,
        enum: ['in_progress', 'completed', 'passed', 'failed', 'expired'],
        default: 'in_progress',
    },
    questions: [questionSchema],
    currentQuestion: {
        type: Number,
        default: 0,
    },
    totalQuestions: {
        type: Number,
        default: 3,
    },
    finalScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    passed: {
        type: Boolean,
        default: false,
    },
    passingThreshold: {
        type: Number,
        default: 70,
    },
    // Difficulty adapts to user
    overallDifficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium',
    },
    // Job context snapshot
    jobSnapshot: {
        title: String,
        companyName: String,
        requiredSkills: [String],
        experienceLevel: String,
        description: String,
    },
    // Timing
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    // Retry cooldown
    retryAvailableAt: { type: Date, default: null },
    attemptNumber: { type: Number, default: 1 },
    // Summary
    resultSummary: {
        overallFeedback: String,
        strongAreas: [String],
        weakAreas: [String],
        recommendations: [String],
    },
}, {
    timestamps: true,
});

// Prevent multiple active interviews for the same job
interviewSchema.index({ user: 1, job: 1, status: 1 });
interviewSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('Interview', interviewSchema);
