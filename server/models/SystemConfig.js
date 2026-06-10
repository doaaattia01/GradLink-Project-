import mongoose from 'mongoose';

const systemConfigSchema = new mongoose.Schema({
    key: {
        type: String,
        required: true,
        unique: true,
    },
    value: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
    },
    description: {
        type: String,
        default: '',
    },
    category: {
        type: String,
        enum: ['matching', 'interview', 'moderation', 'notifications', 'feature_flags', 'general'],
        required: true,
    },
    lastModifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
}, {
    timestamps: true,
});

systemConfigSchema.index({ category: 1 });

// Helper: Get config value with fallback
systemConfigSchema.statics.getValue = async function (key, defaultValue = null) {
    const config = await this.findOne({ key });
    return config ? config.value : defaultValue;
};

// Helper: Set config value
systemConfigSchema.statics.setValue = async function (key, value, userId) {
    return this.findOneAndUpdate(
        { key },
        { value, lastModifiedBy: userId },
        { new: true }
    );
};

export default mongoose.model('SystemConfig', systemConfigSchema);
