import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        maxlength: 200,
    },
    message: {
        type: String,
        required: true,
        maxlength: 2000,
    },
    type: {
        type: String,
        enum: ['announcement', 'alert', 'maintenance', 'account', 'job_moderation', 'campaign'],
        required: true,
    },
    priority: {
        type: String,
        enum: ['low', 'normal', 'high', 'urgent'],
        default: 'normal',
    },
    // Targeting
    targetType: {
        type: String,
        enum: ['all', 'role', 'career_track', 'subscription', 'specific_users'],
        default: 'all',
    },
    targetValue: [String],
    // Delivery
    channels: {
        inApp: { type: Boolean, default: true },
        email: { type: Boolean, default: false },
    },
    actionUrl: {
        type: String,
        default: '',
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
    },
    // Status
    sentBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    sentAt: { type: Date, default: Date.now },
    scheduledFor: { type: Date, default: null },
    status: {
        type: String,
        enum: ['draft', 'scheduled', 'sent', 'cancelled'],
        default: 'sent',
    },
    recipientCount: { type: Number, default: 0 },
    readCount: { type: Number, default: 0 },
}, {
    timestamps: true,
});

notificationSchema.index({ sentAt: -1 });
notificationSchema.index({ status: 1, scheduledFor: 1 });

export default mongoose.model('Notification', notificationSchema);
