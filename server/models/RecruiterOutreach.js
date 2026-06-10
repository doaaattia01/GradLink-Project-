import mongoose from 'mongoose';

const recruiterOutreachSchema = new mongoose.Schema({
    // Who sent it (the recruiter who triggered the scout)
    recruiter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    // The job being scouted for
    job: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job',
        required: true,
    },
    // The candidate being reached out to
    candidate: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    // AI-generated personalized message
    message: {
        type: String,
        required: true,
    },
    // Snapshot of candidate data used to generate the message
    candidateSnapshot: {
        name: String,
        skills: [String],
        matchScore: Number,
        interviewScore: Number,
        interviewPassed: Boolean,
        level: String,
        careerTrack: String,
    },
    // Snapshot of job data
    jobSnapshot: {
        title: String,
        companyName: String,
        requiredSkills: [String],
        experienceLevel: String,
    },
    // Status tracking
    status: {
        type: String,
        enum: ['sent', 'read', 'interested', 'declined', 'expired'],
        default: 'sent',
    },
    readAt: { type: Date, default: null },
    respondedAt: { type: Date, default: null },
    candidateResponse: { type: String, default: '' },
}, {
    timestamps: true,
});

// Prevent duplicate outreach for same job+candidate pair
recruiterOutreachSchema.index({ job: 1, candidate: 1 }, { unique: true });
recruiterOutreachSchema.index({ candidate: 1, status: 1, createdAt: -1 });
recruiterOutreachSchema.index({ recruiter: 1, job: 1, createdAt: -1 });

export default mongoose.model('RecruiterOutreach', recruiterOutreachSchema);
