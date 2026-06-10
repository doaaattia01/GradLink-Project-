import mongoose from 'mongoose';

const analyticsSnapshotSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        unique: true,
    },
    metrics: {
        dau: { type: Number, default: 0 },
        wau: { type: Number, default: 0 },
        mau: { type: Number, default: 0 },
        newUsers: { type: Number, default: 0 },
        totalUsers: { type: Number, default: 0 },
        activeJobs: { type: Number, default: 0 },
        newJobs: { type: Number, default: 0 },
        newApplications: { type: Number, default: 0 },
        totalApplications: { type: Number, default: 0 },
        interviewsCompleted: { type: Number, default: 0 },
        interviewPassRate: { type: Number, default: 0 },
        avgMatchScore: { type: Number, default: 0 },
        conversionRate: { type: Number, default: 0 },
        aiCalls: { type: Number, default: 0 },
        usersByRole: {
            user: { type: Number, default: 0 },
            recruiter: { type: Number, default: 0 },
            admin: { type: Number, default: 0 },
        },
        usersByTrack: { type: mongoose.Schema.Types.Mixed, default: {} },
        usersBySubscription: {
            free: { type: Number, default: 0 },
            pro: { type: Number, default: 0 },
            premium: { type: Number, default: 0 },
        },
    },
}, {
    timestamps: true,
});

analyticsSnapshotSchema.index({ date: -1 });

export default mongoose.model('AnalyticsSnapshot', analyticsSnapshotSchema);
