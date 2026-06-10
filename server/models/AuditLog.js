import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
    actor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    actorEmail: { type: String, default: '' },
    action: {
        type: String,
        enum: [
            'USER_CREATE', 'USER_UPDATE', 'USER_BAN', 'USER_UNBAN', 'USER_DELETE', 'USER_VERIFY',
            'JOB_APPROVE', 'JOB_REJECT', 'JOB_DELETE', 'JOB_FLAG', 'JOB_EDIT',
            'INTERVIEW_CONFIG', 'QUESTION_CREATE', 'QUESTION_UPDATE', 'QUESTION_DELETE',
            'MATCHING_CONFIG', 'SYSTEM_CONFIG',
            'NOTIFICATION_SEND', 'CONTENT_UPDATE',
            'LOGIN_SUCCESS', 'LOGIN_FAILED', 'RATE_LIMIT_HIT',
        ],
        required: true,
    },
    resourceType: {
        type: String,
        enum: ['user', 'job', 'interview', 'question', 'config', 'notification', 'system'],
        required: true,
    },
    resourceId: { type: String, default: '' },
    description: { type: String, default: '' },
    previousState: { type: mongoose.Schema.Types.Mixed, default: null },
    newState: { type: mongoose.Schema.Types.Mixed, default: null },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, {
    timestamps: true,
});

auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1 });
auditLogSchema.index({ createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
