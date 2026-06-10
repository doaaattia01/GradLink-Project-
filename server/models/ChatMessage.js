import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    messages: [{
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
    }],
}, {
    timestamps: true,
});

chatMessageSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('ChatMessage', chatMessageSchema);
