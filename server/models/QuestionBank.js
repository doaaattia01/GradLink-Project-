import mongoose from 'mongoose';

const questionBankSchema = new mongoose.Schema({
    questionText: {
        type: String,
        required: true,
        maxlength: 5000,
    },
    questionType: {
        type: String,
        enum: ['coding', 'scenario', 'design', 'strategy', 'analysis', 'general'],
        required: true,
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        required: true,
    },
    targetSkills: [{
        type: String,
        trim: true,
    }],
    targetCareerTracks: [String],
    targetExperienceLevel: {
        type: String,
        enum: ['student', 'junior', 'mid-level', 'senior', 'any'],
        default: 'any',
    },
    // Evaluation guide
    scoringRubric: {
        excellent: { type: String, default: '' },
        good: { type: String, default: '' },
        adequate: { type: String, default: '' },
        poor: { type: String, default: '' },
    },
    expectedTimeSeconds: { type: Number, default: 300 },
    sampleAnswer: { type: String, default: '' },
    // Analytics (updated periodically)
    analytics: {
        timesUsed: { type: Number, default: 0 },
        averageScore: { type: Number, default: 0 },
        averageTimeTaken: { type: Number, default: 0 },
        discriminationIndex: { type: Number, default: 0 },
    },
    isActive: { type: Boolean, default: true },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
}, {
    timestamps: true,
});

questionBankSchema.index({ questionType: 1, difficulty: 1 });
questionBankSchema.index({ targetSkills: 1 });
questionBankSchema.index({ isActive: 1 });

export default mongoose.model('QuestionBank', questionBankSchema);
