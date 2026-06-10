import mongoose from 'mongoose';

const userNotificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    notification: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Notification',
        required: true,
    },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
    isDismissed: { type: Boolean, default: false },
}, {
    timestamps: true,
});

userNotificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
userNotificationSchema.index({ notification: 1 });

export default mongoose.model('UserNotification', userNotificationSchema);
