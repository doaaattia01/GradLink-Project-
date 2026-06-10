import { Router } from 'express';
import upload from '../middleware/upload.js';
import CVAnalysis from '../models/CVAnalysis.js';
import CareerTrack from '../models/CareerTrack.js';
import {
    extractTextFromFile,
    runLocalAnalysis,
    enhanceCV as enhanceCVService,
    generateCVFromData,
    generateLearningPaths,
    isEffectivelyEmptyCvText,
    hasParseableCvContent,
    getCvContentDiagnostics,
    scoreManualCvData,
} from '../services/aiService.js';
import {
    buildJackRyanLatex,
    compileLatexToPdf,
    LatexCompileError,
} from '../services/latexCvService.js';

// Keep in sync with SKILL_CATEGORIES in src/lib/cvTemplates.js — the four
// canonical professional-skills categories every template renders.
const SKILL_CATEGORY_DEFS = [
    { key: 'languages',   label: 'Languages' },
    { key: 'frameworks',  label: 'Frameworks & Libraries & Tools' },
    { key: 'coreSkills',  label: 'Core Skills' },
    { key: 'otherSkills', label: 'Other Skills' },
];
const SKILL_LABELS = SKILL_CATEGORY_DEFS.map((c) => c.label);
const SKILL_LABEL_LOOKUP = new Map(SKILL_LABELS.map((l) => [l.toLowerCase(), l]));

function parseSkillCell(value) {
    if (Array.isArray(value)) return value.map((s) => String(s).trim()).filter(Boolean);
    if (typeof value !== 'string') return [];
    return value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

// Turn whatever the client sent into the canonical skillGroups array used
// across enhancedCV + extractedData. Handles: object keyed by category name
// (form output), legacy { core, additional }, plain string, or a pre-built
// skillGroups-like array. Empty categories are dropped at render time.
function buildSkillGroups(rawSkills) {
    const groups = SKILL_LABEL_LOOKUP // build empty buckets in canonical order
        ? SKILL_CATEGORY_DEFS.map((c) => ({ category: c.label, items: [] }))
        : [];
    const indexFor = (label) => groups.findIndex((g) => g.category === label);

    if (Array.isArray(rawSkills)) {
        // Could be a flat array of strings OR an array of {category, items}.
        if (rawSkills.length && typeof rawSkills[0] === 'object') {
            for (const g of rawSkills) {
                const canonical = SKILL_LABEL_LOOKUP.get(String(g?.category || g?.label || '').toLowerCase()) || 'Core Skills';
                const idx = indexFor(canonical);
                if (idx >= 0) groups[idx].items.push(...parseSkillCell(g?.items));
            }
        } else {
            groups[indexFor('Core Skills')].items.push(...parseSkillCell(rawSkills));
        }
    } else if (rawSkills && typeof rawSkills === 'object') {
        // Form shape: { languages, frameworks, coreSkills, otherSkills }
        for (const c of SKILL_CATEGORY_DEFS) {
            if (c.key in rawSkills) {
                const idx = indexFor(c.label);
                if (idx >= 0) groups[idx].items.push(...parseSkillCell(rawSkills[c.key]));
            }
        }
        // Legacy { core, additional } shape too
        if ('core' in rawSkills) groups[indexFor('Core Skills')].items.push(...parseSkillCell(rawSkills.core));
        if ('additional' in rawSkills) groups[indexFor('Other Skills')].items.push(...parseSkillCell(rawSkills.additional));
    } else if (typeof rawSkills === 'string') {
        groups[indexFor('Core Skills')].items.push(...parseSkillCell(rawSkills));
    }

    // De-dupe within each category and drop empties
    return groups
        .map((g) => ({ category: g.category, items: [...new Set(g.items)] }))
        .filter((g) => g.items.length);
}

// Registry of LaTeX-pipeline templates. Each entry maps a templateId to the
// builder that turns cvData into a .tex source string. Adding a new LaTeX
// template = one entry here + the .tex file under /templates/<id>/.
const LATEX_TEMPLATE_BUILDERS = {
    'jack-ryan': buildJackRyanLatex,
};

const router = Router();
const FALLBACK_CAREER_TRACKS = {
    frontend: {
        id: 'frontend',
        title: 'Frontend Developer',
        coreSkills: ['JavaScript', 'React', 'HTML', 'CSS', 'TypeScript', 'Git', 'Responsive Design', 'REST'],
        optionalSkills: ['Vue', 'Angular', 'Tailwind', 'GraphQL', 'Testing', 'Docker', 'Figma'],
    },
    backend: {
        id: 'backend',
        title: 'Backend Developer',
        coreSkills: ['Node', 'Express', 'Python', 'SQL', 'MongoDB', 'REST', 'Git', 'Docker'],
        optionalSkills: ['GraphQL', 'AWS', 'Kubernetes', 'CI/CD', 'Testing', 'PostgreSQL', 'Redis'],
    },
    fullstack: {
        id: 'fullstack',
        title: 'Full Stack Developer',
        coreSkills: ['JavaScript', 'React', 'Node', 'Express', 'MongoDB', 'HTML', 'CSS', 'Git', 'REST'],
        optionalSkills: ['TypeScript', 'Docker', 'AWS', 'GraphQL', 'Testing', 'CI/CD', 'PostgreSQL'],
    },
    'data-analyst': {
        id: 'data-analyst',
        title: 'Data Analyst',
        coreSkills: ['Python', 'SQL', 'Data Analysis', 'Excel', 'Tableau', 'Statistics'],
        optionalSkills: ['Machine Learning', 'R', 'Power BI', 'Git', 'AWS'],
    },
    'data-scientist': {
        id: 'data-scientist',
        title: 'Data Scientist',
        coreSkills: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Data Analysis'],
        optionalSkills: ['Docker', 'AWS', 'Kubernetes', 'Git', 'R', 'Deep Learning'],
    },
    uiux: {
        id: 'uiux',
        title: 'UI/UX Designer',
        coreSkills: ['Figma', 'CSS', 'HTML', 'Responsive Design', 'User Research', 'User Experience'],
        optionalSkills: ['JavaScript', 'React', 'Tailwind', 'Adobe XD', 'Prototyping'],
    },
    devops: {
        id: 'devops',
        title: 'DevOps Engineer',
        coreSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git', 'Linux'],
        optionalSkills: ['Python', 'Terraform', 'Ansible', 'Monitoring', 'Bash'],
    },
    mobile: {
        id: 'mobile',
        title: 'Mobile Developer',
        coreSkills: ['JavaScript', 'React', 'TypeScript', 'Git', 'REST', 'Mobile Development'],
        optionalSkills: ['Swift', 'Kotlin', 'Flutter', 'Firebase', 'Testing', 'Docker'],
    },
};

function resolveCareerTrack(selectedCareerTrack, databaseTrack) {
    if (databaseTrack) return databaseTrack;
    if (selectedCareerTrack && FALLBACK_CAREER_TRACKS[selectedCareerTrack]) {
        return FALLBACK_CAREER_TRACKS[selectedCareerTrack];
    }
    return null;
}

function hasRequiredCvContent(userData) {
    const hasContact = userData?.name?.trim() && userData?.email?.trim() && userData?.phone?.trim() && userData?.location?.trim();
    if (!hasContact) {
        return 'Name, email, phone, and location are required';
    }

    const hasEducation = (userData.education || []).some((edu) =>
        String(edu.school || '').trim() && String(edu.degree || '').trim()
    );
    if (!hasEducation) {
        return 'At least one education entry with school and degree is required';
    }

    const hasExperience = (userData.experience || []).some((exp) =>
        String(exp.company || '').trim() &&
        String(exp.title || '').trim() &&
        String(exp.description || '').trim()
    );
    const hasProject = (userData.projects || []).some((project) =>
        String(project.name || '').trim() &&
        String(project.description || '').trim()
    );
    if (!hasExperience && !hasProject) {
        return 'At least one experience or project entry is required';
    }

    // The form may send skills as a string (legacy) OR an object with the four
    // category keys. Count items across all shapes.
    const skillsField = userData.skills;
    let skillCount = 0;
    if (typeof skillsField === 'string') {
        skillCount = skillsField.split(',').map((s) => s.trim()).filter(Boolean).length;
    } else if (Array.isArray(skillsField)) {
        skillCount = skillsField.filter((s) => String(s).trim()).length;
    } else if (skillsField && typeof skillsField === 'object') {
        skillCount = Object.values(skillsField)
            .flatMap((v) => (Array.isArray(v) ? v : String(v || '').split(/[,\n]/)))
            .map((s) => String(s).trim())
            .filter(Boolean)
            .length;
    }
    if (skillCount === 0) {
        return 'At least one skill is required';
    }

    return null;
}

// POST /api/cv/generate — Create CV from manual data
router.post('/generate', async (req, res) => {
    try {
        const { userData, templateId } = req.body;
        const user = req.user;

        if (!userData) {
            return res.status(400).json({ success: false, message: 'CV details are required' });
        }

        const validationError = hasRequiredCvContent(userData);
        if (validationError) {
            return res.status(400).json({ success: false, message: validationError });
        }

        let databaseCareerTrack = null;
        if (user.selectedCareerTrack) {
            databaseCareerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack }).lean();
        }
        const careerTrack = resolveCareerTrack(user.selectedCareerTrack, databaseCareerTrack);
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        // Build the canonical 4-category skillGroups from whatever the form sent,
        // then derive a flat string for the legacy scorer + AI generator.
        const skillGroups = buildSkillGroups(userData.skills);
        const flatSkills = skillGroups.flatMap((g) => g.items);
        const userDataForLegacy = { ...userData, skills: flatSkills.join(', ') };

        const manualScore = scoreManualCvData(userDataForLegacy, careerTrack);
        const aiGeneratedCV = await generateCVFromData(userDataForLegacy, careerTrack);
        const formattedCV = {
            ...aiGeneratedCV,
            summary: aiGeneratedCV.summary || userData.summary || '',
            contact: {
                email: userData.email?.trim() || user.email,
                phone: userData.phone?.trim() || '',
                location: userData.location?.trim() || '',
                linkedin: userData.linkedin?.trim() || '',
            },
            // Canonical form — every template reads this.
            skillGroups,
            // Legacy mirror so older render paths that still touch skills.core/additional don't break.
            skills: {
                core: flatSkills.length ? flatSkills : (aiGeneratedCV.skills?.core || manualScore.skills),
                additional: aiGeneratedCV.skills?.additional || [],
                suggested: [],
            },
            // For each experience: keep AI-rewritten content (bullets, etc.) but ALWAYS
            // preserve user-entered metadata fields (duration, location). The AI doesn't
            // return those — they're authoritative from the form.
            experiences: (() => {
                const aiExp = aiGeneratedCV.experiences || [];
                const userExp = userData.experience || [];
                const source = aiExp.length ? aiExp : userExp.map(exp => ({
                    title: exp.title,
                    company: exp.company,
                    duration: exp.duration,
                    location: exp.location,
                    enhanced: exp.title,
                    details: [exp.description].filter(Boolean),
                }));
                return source.map((item, i) => ({
                    ...item,
                    duration: item.duration || userExp[i]?.duration || '',
                    location: item.location || userExp[i]?.location || '',
                }));
            })(),
            // For each project: same pattern. Preserve user-entered techStack + year
            // even when the AI generator returns its own version (the AI typically
            // doesn't carry these fields through).
            projects: (() => {
                const aiProj = aiGeneratedCV.projects || [];
                const userProj = userData.projects || [];
                const source = aiProj.length ? aiProj : userProj.map(proj => ({
                    name: proj.name,
                    enhanced: proj.name,
                    description: proj.description,
                    details: [proj.description].filter(Boolean),
                }));
                return source.map((item, i) => {
                    const userTech = userProj[i]?.tech;
                    return {
                        ...item,
                        techStack: item.techStack || userTech || '',
                        year: item.year || userProj[i]?.year || '',
                    };
                });
            })(),
            education: aiGeneratedCV.education?.length
                ? aiGeneratedCV.education
                : userData.education?.map(edu => `${edu.degree} from ${edu.school}`).filter(s => s !== ' from ') || [],
            certifications: aiGeneratedCV.certifications?.length
                ? aiGeneratedCV.certifications
                : userData.certifications?.split(',').map(c => c.trim()).filter(Boolean) || [],
            atsScore: Math.max(aiGeneratedCV.atsScore || 0, manualScore.atsScore),
            improvements: aiGeneratedCV.improvements?.length ? aiGeneratedCV.improvements : [],
            keywords: aiGeneratedCV.keywords?.length
                ? aiGeneratedCV.keywords
                : [...manualScore.matchedCore, ...manualScore.matchedOptional].slice(0, 8),
            templateId: templateId || 'modern'
        };

        // Correctly map userData to extractedData schema
        const extractedData = {
            // Keep the structured groups so re-enhance preserves the four categories.
            skillGroups,
            // Flat list mirror for any legacy reader.
            skills: formattedCV.skills.core,
            experiences: formattedCV.experiences.map(exp => ({
                title: exp.title,
                company: exp.company,
                duration: exp.duration,
                location: exp.location,
                details: exp.details,
            })),
            projects: formattedCV.projects.map(proj => ({
                name: proj.name,
                description: proj.description,
                // Carry both the unified `techStack` (what every renderer reads) AND
                // the legacy `technologies` array so older code keeps working.
                techStack: proj.techStack || proj.tech || '',
                technologies: typeof proj.techStack === 'string'
                    ? proj.techStack.split(',').map(t => t.trim()).filter(Boolean)
                    : (Array.isArray(proj.techStack) ? proj.techStack : (
                        proj.tech ? String(proj.tech).split(',').map(t => t.trim()).filter(Boolean) : []
                    )),
                year: proj.year || '',
            })),
            education: formattedCV.education,
            certifications: formattedCV.certifications,
            summary: formattedCV.summary,
            contact: formattedCV.contact,
        };

        // Create an analysis record for the generated CV
        const analysis = await CVAnalysis.create({
            user: user._id,
            fileName: `manual_${careerTrack?.id || 'cv'}.txt`,
            fileSize: 0,
            rawText: "Generated manually from builder",
            careerTrack: careerTrack?.id || 'manual',
            extractedData: extractedData,
            enhancedCV: formattedCV,
            scores: {
                overall: manualScore.atsScore,
                ats: manualScore.atsScore,
                relevance: manualScore.skillMatchScore,
                clarity: manualScore.cvQualityScore,
            },
            analysis: {
                summary: formattedCV.summary,
                recommendations: ["Ensure all your achievements are quantified."]
            }
        });

        // Persist contact info entered in the builder onto the User record. The
        // CV-specific contact was getting wiped whenever the enhanced blob was
        // rebuilt; storing it on the user gives the frontend a stable fallback
        // across every template and every refresh.
        if (typeof userData.phone === 'string' && userData.phone.trim()) user.phone = userData.phone.trim();
        if (typeof userData.location === 'string' && userData.location.trim()) user.location = userData.location.trim();
        if (typeof userData.linkedin === 'string' && userData.linkedin.trim()) user.linkedin = userData.linkedin.trim();
        if (typeof userData.github === 'string' && userData.github.trim()) user.github = userData.github.trim();
        if (typeof userData.portfolio === 'string' && userData.portfolio.trim()) user.portfolio = userData.portfolio.trim();

        user.addXP(40);
        user.addBadge({ id: 'cv_builder', name: 'CV Builder', icon: '🏗️' });
        await user.save();

        res.status(201).json({
            success: true,
            analysisId: analysis._id,
            enhancedCV: formattedCV,
            user: {
                xp: user.xp,
                level: user.level,
                badges: user.badges,
                phone: user.phone,
                location: user.location,
                linkedin: user.linkedin,
                github: user.github,
                portfolio: user.portfolio,
            },
        });
    } catch (error) {
        console.error('❌ CV generation error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate CV',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined 
        });
    }
});

// POST /api/cv/upload — Upload and analyze CV
router.post('/upload', upload.single('cv'), async (req, res) => {
    try {
        console.log('CV upload route reached', {
            routeReached: true,
            fieldName: req.file?.fieldname || null,
            filePresent: Boolean(req.file),
            ollamaReached: false,
        });
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please upload a CV file' });
        }

        console.log('📥 CV upload received', {
            fileName: req.file.originalname,
            mimeType: req.file.mimetype,
            extension: req.file.originalname.split('.').pop()?.toLowerCase() || '',
            size: req.file.size,
            hasBuffer: Boolean(req.file.buffer?.length),
        });
        const user = req.user;

        // Get career track
        let databaseCareerTrack = null;
        if (user.selectedCareerTrack) {
            databaseCareerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack }).lean();
        }
        const careerTrack = resolveCareerTrack(user.selectedCareerTrack, databaseCareerTrack);
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        let text = '';
        try {
            text = await extractTextFromFile(req.file.buffer, req.file.mimetype, req.file.originalname);
            console.log('📝 CV extracted text summary', {
                fileName: req.file.originalname,
                textLength: text.replace(/\s+/g, '').length,
                ollamaReached: false,
            });
        } catch (error) {
            console.warn('CV upload extraction rejected', {
                fileName: req.file.originalname,
                mimeType: req.file.mimetype,
                extension: req.file.originalname.split('.').pop()?.toLowerCase() || '',
                size: req.file.size,
                reason: error.code || error.message,
                parser: error.parser || null,
                ollamaReached: false,
            });
            if (error.code === 'PDF_IMAGE_BASED' || error.code === 'PDF_TEXT_TOO_LOW') {
                return res.status(400).json({
                    success: false,
                    message: 'This PDF may be scanned or image-based, so we could not read enough text from it. Please upload a text-based PDF or DOCX resume.',
                });
            }

            if (error.code === 'DOCX_NO_TEXT' || error.code === 'DOCX_TEXT_TOO_LOW') {
                return res.status(400).json({
                    success: false,
                    message: 'We could not read enough text from this DOCX file. Please upload a non-empty DOCX resume with selectable text.',
                });
            }

            return res.status(400).json({
                success: false,
                message: 'We could not read this file as a valid CV. Please upload a text-based PDF or DOCX resume.',
            });
        }

        const hasText = Boolean(text && text.trim());
        const effectivelyEmpty = hasText ? isEffectivelyEmptyCvText(text) : true;
        const diagnostics = hasText ? getCvContentDiagnostics(text) : null;
        const parseable = diagnostics?.parseable || false;

        if (!hasText || effectivelyEmpty || !parseable) {
            console.warn('CV upload content validation failed', {
                fileName: req.file.originalname,
                mimeType: req.file.mimetype,
                size: req.file.size,
                hasText,
                effectivelyEmpty,
                parseable,
                extractedTextLength: text.replace(/\s+/g, '').length,
                validationReasons: diagnostics?.reasons || ['no-text-extracted'],
                rejectedBy: !hasText
                    ? 'text-presence-check'
                    : effectivelyEmpty
                        ? 'isEffectivelyEmptyCvText'
                        : 'getCvContentDiagnostics',
                signalCount: diagnostics?.signalCount,
                sectionCount: diagnostics?.sectionCount,
                skillMentions: diagnostics?.skillMentions,
                toolSignalCount: diagnostics?.toolSignalCount,
                contentBlocks: diagnostics?.contentBlocks,
                evidenceScore: diagnostics?.evidenceScore,
                ollamaReached: false,
            });
            return res.status(400).json({
                success: false,
                message: effectivelyEmpty
                    ? 'We could not read enough text from this file. It may be empty, scanned, or image-based. Please upload a text-based PDF or DOCX resume.'
                    : 'This file does not appear to contain enough resume or CV information to analyze. Please upload a text-based PDF or DOCX resume.',
            });
        }

        // Run local analysis instead of AI
        console.log('CV upload entering analysis', {
            fileName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            analysisReached: true,
            analysisEngine: 'local',
            ollamaReached: false,
        });
        const result = runLocalAnalysis(text, careerTrack);
        const learningPaths = generateLearningPaths(result.skillGaps);

        // Save to database
        const analysis = await CVAnalysis.create({
            user: user._id,
            fileName: req.file.originalname,
            fileSize: req.file.size,
            rawText: text,
            careerTrack: careerTrack.id,
            extractedData: result.extractedData,
            scores: result.scores,
            skillGaps: result.skillGaps,
            analysis: result.analysis,
            learningPaths: learningPaths,
        });

        // Award XP and badge
        user.addXP(50);
        user.addBadge({ id: 'first_analysis', name: 'First Analysis', icon: '🎯' });
        await user.save();

        res.status(201).json({
            success: true,
            analysis: {
                id: analysis._id,
                fileName: analysis.fileName,
                extractedData: analysis.extractedData,
                scores: analysis.scores,
                skillGaps: analysis.skillGaps,
                analysis: analysis.analysis,
                learningPaths: analysis.learningPaths,
                createdAt: analysis.createdAt,
            },
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                companyName: user.companyName,
                selectedCareerTrack: user.selectedCareerTrack,
                onboardingComplete: user.onboardingComplete,
                xp: user.xp,
                level: user.level,
                badges: user.badges,
                subscription: user.subscription,
                settings: user.settings,
            },
        });
    } catch (error) {
        console.error('CV upload error:', error);
        res.status(500).json({ success: false, message: 'Failed to analyze CV. Please try again.' });
    }
});

// POST /api/cv/analyze-text — Analyze raw text (for sample CV)
router.post('/analyze-text', async (req, res) => {
    try {
        const { text } = req.body;
        const user = req.user;

        if (!text || text.trim().length < 50) {
            return res.status(400).json({ success: false, message: 'CV text is too short' });
        }

        let databaseCareerTrack = null;
        if (user.selectedCareerTrack) {
            databaseCareerTrack = await CareerTrack.findOne({ id: user.selectedCareerTrack }).lean();
        }
        const careerTrack = resolveCareerTrack(user.selectedCareerTrack, databaseCareerTrack);
        if (!careerTrack) {
            return res.status(400).json({ success: false, message: 'Please select a career track first' });
        }

        if (isEffectivelyEmptyCvText(text) || !hasParseableCvContent(text)) {
            return res.status(400).json({
                success: false,
                message: 'We could not read enough CV text to analyze this reliably. Please provide more content.',
            });
        }

        const result = runLocalAnalysis(text, careerTrack);
        const learningPaths = generateLearningPaths(result.skillGaps);

        const analysis = await CVAnalysis.create({
            user: user._id,
            fileName: 'pasted_text.txt',
            fileSize: Buffer.byteLength(text, 'utf8'),
            rawText: text,
            careerTrack: careerTrack.id,
            extractedData: result.extractedData,
            scores: result.scores,
            skillGaps: result.skillGaps,
            analysis: result.analysis,
            learningPaths,
        });

        user.addXP(50);
        user.addBadge({ id: 'first_analysis', name: 'First Analysis', icon: '🎯' });
        await user.save();

        res.status(201).json({
            success: true,
            analysis: {
                id: analysis._id,
                fileName: analysis.fileName,
                extractedData: analysis.extractedData,
                scores: analysis.scores,
                skillGaps: analysis.skillGaps,
                analysis: analysis.analysis,
                learningPaths: analysis.learningPaths,
                createdAt: analysis.createdAt,
            },
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                companyName: user.companyName,
                selectedCareerTrack: user.selectedCareerTrack,
                onboardingComplete: user.onboardingComplete,
                xp: user.xp,
                level: user.level,
                badges: user.badges,
                subscription: user.subscription,
                settings: user.settings,
            },
        });
    } catch (error) {
        console.error('CV text analysis error:', error);
        res.status(500).json({ success: false, message: 'Failed to analyze CV text' });
    }
});

// POST /api/cv/export/latex — Compile a LaTeX-pipeline template to PDF.
// Body: { templateId: 'jack-ryan', cvData: {...} }
// Returns: application/pdf stream. Static path is declared BEFORE /:id routes
// so the route parser doesn't capture "export" as an id.
router.post('/export/latex', async (req, res) => {
    try {
        const { templateId, cvData } = req.body || {};
        if (!templateId || typeof templateId !== 'string') {
            return res.status(400).json({ success: false, message: 'templateId is required' });
        }
        const builder = LATEX_TEMPLATE_BUILDERS[templateId];
        if (!builder) {
            return res.status(404).json({ success: false, message: `Unknown LaTeX template: ${templateId}` });
        }
        if (!cvData || typeof cvData !== 'object') {
            return res.status(400).json({ success: false, message: 'cvData is required' });
        }

        const tex = await builder(cvData);
        const pdf = await compileLatexToPdf(tex, { jobName: `${templateId}-${req.user._id}` });

        const safeName = String(cvData?.personalInfo?.fullName || cvData?.name || 'CV')
            .replace(/[^A-Za-z0-9_-]+/g, '_')
            .slice(0, 60);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}_${templateId}.pdf"`);
        res.setHeader('Content-Length', pdf.length);
        return res.end(pdf);
    } catch (error) {
        if (error instanceof LatexCompileError) {
            console.error('LaTeX compile failed:', error.message, error.stderr ? `\n${error.stderr}` : '');
            const status = error.missingBinary ? 503 : 500;
            return res.status(status).json({
                success: false,
                message: error.message,
                ...(process.env.NODE_ENV !== 'production' && error.stderr ? { detail: error.stderr } : {}),
            });
        }
        console.error('LaTeX export error:', error);
        return res.status(500).json({ success: false, message: 'Failed to generate LaTeX PDF' });
    }
});

// POST /api/cv/:id/enhance — Enhance an analyzed CV (Manual Version)
router.post('/:id/enhance', async (req, res) => {
    try {
        const { templateId } = req.body;
        const analysis = await CVAnalysis.findById(req.params.id);
        if (!analysis) {
            return res.status(404).json({ success: false, message: 'Analysis not found' });
        }
        if (String(analysis.user) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: 'Forbidden' });
        }

        const databaseTrack = await CareerTrack.findOne({ id: analysis.careerTrack });
        // The DB may not have a CareerTrack record matching the analysis's track id
        // (older analyses, seed data missing, custom slugs). Fall back to the hardcoded
        // FALLBACK_CAREER_TRACKS, and to "fullstack" as a last resort, so downstream
        // scoring code can always read coreSkills / optionalSkills without crashing.
        const careerTrack = resolveCareerTrack(analysis.careerTrack, databaseTrack)
            || FALLBACK_CAREER_TRACKS.fullstack;

        // Call AI Enhancement service
        const isPremium = req.user.subscription?.tier === 'pro' || req.user.subscription?.tier === 'premium';
        let enhanced = await enhanceCVService(analysis.extractedData, careerTrack, isPremium);

        // Always overlay the user record's contact info on top of whatever the
        // enhancer produced. The CV-file parser frequently misses contact
        // fields (phone numbers in non-US formats, LinkedIn URLs, etc.), which
        // is how the user ended up with an enhanced CV showing only their email.
        enhanced.contact = enhanced.contact || {};
        const pickContact = (cvVal, userVal) => {
            const fromCv = typeof cvVal === 'string' ? cvVal.trim() : '';
            const fromUser = typeof userVal === 'string' ? userVal.trim() : '';
            return fromCv || fromUser || '';
        };
        enhanced.contact = {
            email: pickContact(enhanced.contact.email, req.user.email),
            phone: pickContact(enhanced.contact.phone, req.user.phone),
            location: pickContact(enhanced.contact.location, req.user.location),
            linkedin: pickContact(enhanced.contact.linkedin, req.user.linkedin),
            github: pickContact(enhanced.contact.github, req.user.github),
            portfolio: pickContact(enhanced.contact.portfolio, req.user.portfolio),
        };

        // Preserve / synthesize the canonical skillGroups so every template gets
        // the four professional-skills categories. enhanceCVService() flattens
        // skills into a single list, which would lose category info on re-enhance.
        const storedGroups = analysis.extractedData?.skillGroups;
        if (Array.isArray(storedGroups) && storedGroups.length) {
            enhanced.skillGroups = storedGroups;
        } else {
            enhanced.skillGroups = buildSkillGroups(analysis.extractedData?.skills || enhanced.skills);
        }
        
        // Ensure templateId is applied
        enhanced.templateId = templateId || 'modern';

        // Save enhanced CV to analysis
        analysis.enhancedCV = enhanced;
        analysis.scores.ats = enhanced.atsScore || 85;
        analysis.scores.overall = Math.round(((analysis.scores.ats || 85) + (analysis.scores.careerReadiness || 85)) / 2);
        await analysis.save();

        // Award badge
        req.user.addXP(30);
        req.user.addBadge({ id: 'cv_upgraded', name: 'CV Upgraded', icon: '✨' });
        await req.user.save();

        res.json({
            success: true,
            enhancedCV: enhanced,
            user: { xp: req.user.xp, level: req.user.level, badges: req.user.badges },
        });
    } catch (error) {
        console.error('❌ CV enhance error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to format CV',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// GET /api/cv/history — Get analysis history
router.get('/history', async (req, res) => {
    try {
        const analyses = await CVAnalysis.find({ user: req.user._id })
            .select('fileName scores careerTrack createdAt')
            .sort({ createdAt: -1 })
            .limit(20);

        res.json({ success: true, analyses });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch history' });
    }
});

// GET /api/cv/latest — Get latest analysis
router.get('/latest', async (req, res) => {
    try {
        const analysis = await CVAnalysis.findOne({ user: req.user._id })
            .select('-rawText')
            .sort({ createdAt: -1 });

        if (!analysis) {
            return res.json({ success: true, analysis: null });
        }

        res.json({ success: true, analysis });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch latest analysis' });
    }
});

// GET /api/cv/:id — Get specific analysis
router.get('/:id', async (req, res) => {
    try {
        const analysis = await CVAnalysis.findById(req.params.id).select('-rawText');
        if (!analysis) {
            return res.status(404).json({ success: false, message: 'Analysis not found' });
        }
        if (String(analysis.user) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: 'Forbidden' });
        }
        res.json({ success: true, analysis });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch analysis' });
    }
});

export default router;
