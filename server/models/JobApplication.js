import mongoose from 'mongoose';

const jobApplicationSchema = new mongoose.Schema({
    job: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job',
        required: true,
    },
    applicant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    // Snapshot of applicant's profile at time of application
    profileSnapshot: {
        name: String,
        email: String,
        skills: [String],
        experience: {
            summary: String,
            years: Number,
            details: [String],
        },
        education: [String],
        careerTrack: String,
        level: String,
        atsScore: Number,
    },
    coverLetter: {
        type: String,
        default: '',
        maxlength: 3000,
    },
    status: {
        type: String,
        enum: ['pending', 'reviewed', 'shortlisted', 'accepted', 'rejected'],
        default: 'pending',
    },
    matchScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    matchedSkills: [{
        type: String,
    }],
    messages: [{
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        senderRole: {
            type: String,
            enum: ['user', 'recruiter'],
            required: true,
        },
        recipientRole: {
            type: String,
            enum: ['user', 'recruiter'],
            required: true,
        },
        body: {
            type: String,
            required: true,
            maxlength: 3000,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
        readAt: {
            type: Date,
            default: null,
        },
        createdAt: {
            type: Date,
            default: Date.now,
        },
    }],
}, {
    timestamps: true,
});

// Prevent duplicate applications
jobApplicationSchema.index({ job: 1, applicant: 1 }, { unique: true });
jobApplicationSchema.index({ job: 1, matchScore: -1 });

export default mongoose.model('JobApplication', jobApplicationSchema);
