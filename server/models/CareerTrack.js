import mongoose from 'mongoose';

const careerTrackSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    icon: String,
    description: String,
    coreSkills: [String],
    optionalSkills: [String],
    experienceBenchmarks: {
        internships: Number,
        projects: Number,
        certifications: Number,
    },
    marketDemand: { type: String, enum: ['high', 'medium', 'low'], default: 'high' },
    averageSalary: {
        entry: Number,
        mid: Number,
        senior: Number,
    },
    isActive: { type: Boolean, default: true },
}, {
    timestamps: true,
});

export default mongoose.model('CareerTrack', careerTrackSchema);
