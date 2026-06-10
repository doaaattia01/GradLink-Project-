import mongoose from 'mongoose';

const communityCommentSchema = new mongoose.Schema({
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    body: {
        type: String,
        required: true,
        maxlength: 500,
        trim: true,
    },
}, {
    timestamps: true,
});

const communityPostSchema = new mongoose.Schema({
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    body: {
        type: String,
        required: true,
        maxlength: 1000,
        trim: true,
    },
    externalLink: {
        type: String,
        trim: true,
        default: '',
    },
    likes: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    }],
    comments: [communityCommentSchema],
}, {
    timestamps: true,
});

communityPostSchema.index({ createdAt: -1 });

export default mongoose.model('CommunityPost', communityPostSchema);
