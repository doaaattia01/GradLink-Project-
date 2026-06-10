import mongoose from 'mongoose';

// One LearningPath per (user, skill). The flow is:
//   1. POST /suggest-courses        →  Ollama returns 4–5 { title, platform } items
//   2. POST /select-course          →  user picks one or pastes their own URL
//                                       →  Ollama generates a 6–10 topic checklist
//   3. PATCH /checklist/:id         →  user ticks topics, readinessPercent recomputes
//
// We intentionally never store course URLs from Ollama — the user's flow always
// goes through a Google search button so they find the real, current link
// themselves. The only URL we save is one the user explicitly pasted.

const suggestionSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    platform: { type: String, required: true, trim: true },
}, { _id: false });

const checklistItemSchema = new mongoose.Schema({
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
}, { _id: false });

const selectedCourseSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    platform: { type: String, required: true, trim: true },
    // Only populated when the user pasted a URL themselves. Never set from
    // Ollama output — that side of the flow always goes through Google search.
    url: { type: String, default: '', trim: true },
    selectedAt: { type: Date, default: Date.now },
}, { _id: false });

const learningPathSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    skill: { type: String, required: true, trim: true },
    // 'critical' | 'improvement' | 'competitive' — mirrors the CVAnalysis.skillGaps buckets
    category: {
        type: String,
        enum: ['critical', 'improvement', 'competitive', 'manual'],
        default: 'manual',
    },
    // Readiness boost the analyzer attributes to closing this gap (0–100).
    impact: { type: Number, default: 0 },
    // Ollama's 4–5 suggestions for this skill. Re-generated if user requests again.
    suggestions: { type: [suggestionSchema], default: [] },
    // The course the user committed to. null until they pick.
    selectedCourse: { type: selectedCourseSchema, default: null },
    // 6–10 topics generated AFTER course selection, derived from that specific
    // course title + platform (not the generic skill name).
    checklist: { type: [checklistItemSchema], default: [] },
    // Cached completion percentage so the dashboard doesn't have to recompute
    // across N paths. Updated whenever the checklist is toggled.
    readinessPercent: { type: Number, default: 0, min: 0, max: 100 },
    // Set the FIRST time readinessPercent hits 100. Stays set even if the user
    // later un-checks a topic — we treat completion as a one-way milestone for
    // XP / badges / Growth Tracking, but the live readiness number can still
    // dip below 100 if they un-check things.
    completedAt: { type: Date, default: null },
}, { timestamps: true });

// One learning path per skill per user — the select-course route upserts on this.
learningPathSchema.index({ user: 1, skill: 1 }, { unique: true });

// Method to recompute readinessPercent from the checklist. Call before save()
// whenever the checklist is mutated.
learningPathSchema.methods.recomputeReadiness = function () {
    if (!this.checklist || !this.checklist.length) {
        this.readinessPercent = 0;
        return this.readinessPercent;
    }
    const done = this.checklist.filter((t) => t.completed).length;
    this.readinessPercent = Math.round((done / this.checklist.length) * 100);
    return this.readinessPercent;
};

const LearningPath = mongoose.model('LearningPath', learningPathSchema);
export default LearningPath;
