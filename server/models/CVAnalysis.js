import mongoose from 'mongoose';

const cvAnalysisSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    // Original CV data
    fileName: String,
    fileSize: Number,
    rawText: String,
    // Extracted data
    extractedData: {
        skills: [String],
        experiences: [{
            title: String,
            company: String,
            duration: String,
            details: [String],
        }],
        projects: [{
            name: String,
            description: String,
            technologies: [String],
        }],
        education: [String],
        certifications: [String],
        summary: String,
    },
    // Career track evaluated against
    careerTrack: {
        type: String,
        required: true,
    },
    // Scores
    scores: {
        overall: { type: Number, min: 0, max: 100 },
        ats: { type: Number, min: 0, max: 100 },
        careerReadiness: { type: Number, min: 0, max: 100 },
        skillMatch: { type: Number, min: 0, max: 100 },
        experience: { type: Number, min: 0, max: 100 },
        cvQuality: { type: Number, min: 0, max: 100 },
        marketCompetitiveness: { type: Number, min: 0, max: 100 },
    },
    // Skill gaps
    skillGaps: {
        critical: [{
            skill: String,
            description: String,
            impact: Number,
        }],
        improvement: [{
            skill: String,
            description: String,
            impact: Number,
        }],
        competitive: [{
            skill: String,
            description: String,
            impact: Number,
        }],
    },
    // Analysis results
    analysis: {
        summary: String,
        strengths: [String],
        weaknesses: [String],
        recommendations: [String],
    },
    // Learning paths generated
    learningPaths: [{
        skill: String,
        priority: Number,
        estimatedTime: String,
        readinessBoost: Number,
        courses: [{
            title: String,
            provider: String,
            duration: String,
            level: String,
            rating: Number,
            impact: Number,
            url: String,
        }],
    }],
    // Enhanced CV (if generated)
    enhancedCV: {
        summary: String,
        skills: {
            core: [String],
            additional: [String],
            suggested: [String],
        },
        experiences: [{
            title: String,
            company: String,
            duration: String,
            original: String,
            enhanced: String,
            details: [String],
        }],
        projects: [{
            name: String,
            original: String,
            enhanced: String,
            description: String,
            details: [String],
        }],
        education: [String],
        certifications: [String],
        improvements: [String],
        keywords: [String],
        atsScore: Number,
        templateId: { type: String, default: 'modern' },
    },
}, {
    timestamps: true,
});

// Index for efficient user history queries
cvAnalysisSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('CVAnalysis', cvAnalysisSchema);
