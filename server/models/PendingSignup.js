import mongoose from 'mongoose';

const pendingSecurityQuestionSchema = new mongoose.Schema({
    question: {
        type: String,
        required: true,
        trim: true,
    },
    answer: {
        type: String,
        required: true,
        trim: true,
    },
}, { _id: false });

const pendingSignupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        index: true,
    },
    password: {
        type: String,
        required: true,
        select: false,
    },
    role: {
        type: String,
        enum: ['user', 'recruiter'],
        default: 'user',
    },
    companyName: {
        type: String,
        trim: true,
        default: '',
    },
    securityQuestions: {
        type: [pendingSecurityQuestionSchema],
        default: [],
        select: false,
    },
    emailVerificationCode: {
        type: String,
        select: false,
    },
    emailVerificationExpires: {
        type: Date,
        required: true,
        index: { expires: 0 },
    },
}, {
    timestamps: true,
});

export default mongoose.model('PendingSignup', pendingSignupSchema);
