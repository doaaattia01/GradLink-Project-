import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema({
    recruiter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    title: {
        type: String,
        required: [true, 'Job title is required'],
        trim: true,
        maxlength: 200,
    },
    description: {
        type: String,
        required: [true, 'Job description is required'],
        maxlength: 5000,
    },
    salaryMin: {
        type: Number,
        default: null,
    },
    salaryMax: {
        type: Number,
        default: null,
    },
    salaryCurrency: {
        type: String,
        default: 'USD',
    },
    locationType: {
        type: String,
        enum: ['on-site', 'remote', 'hybrid'],
        required: true,
    },
    experienceLevel: {
        type: String,
        enum: ['student', 'junior', 'mid-level', 'senior'],
        required: true,
    },
    requiredSkills: [{
        type: String,
        trim: true,
    }],
    companyName: {
        type: String,
        trim: true,
        default: '',
    },
    location: {
        type: String,
        trim: true,
        default: '',
    },
    atsStrictness: {
        type: String,
        enum: ['lenient', 'balanced', 'strict'],
        default: 'balanced',
    },
    status: {
        type: String,
        enum: ['draft', 'pending_review', 'active', 'rejected', 'closed', 'flagged', 'removed'],
        default: 'active',
    },
    applicantCount: {
        type: Number,
        default: 0,
    },
    viewCount: {
        type: Number,
        default: 0,
    },
    moderatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    moderatedAt: {
        type: Date,
        default: null,
    },
    moderationNote: {
        type: String,
        default: '',
    },
    flagReason: {
        type: String,
        default: '',
    },
}, {
    timestamps: true,
});

// Index for efficient queries
jobSchema.index({ recruiter: 1, status: 1 });
jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ requiredSkills: 1 });

export default mongoose.model('Job', jobSchema);
