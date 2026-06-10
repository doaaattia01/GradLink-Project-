// AI CV Analysis Engine - Simulated AI Processing
// In production, this would call an LLM API (e.g., OpenAI, Gemini)

const SKILL_SYNONYMS = {
    'js': 'JavaScript', 'javascript': 'JavaScript', 'ecmascript': 'JavaScript',
    'ts': 'TypeScript', 'typescript': 'TypeScript',
    'react': 'React', 'reactjs': 'React', 'react.js': 'React',
    'vue': 'Vue.js', 'vuejs': 'Vue.js', 'vue.js': 'Vue.js',
    'angular': 'Angular', 'angularjs': 'Angular',
    'node': 'Node.js', 'nodejs': 'Node.js', 'node.js': 'Node.js',
    'python': 'Python', 'py': 'Python',
    'html': 'HTML', 'html5': 'HTML',
    'css': 'CSS', 'css3': 'CSS', 'scss': 'CSS', 'sass': 'CSS',
    'sql': 'SQL', 'mysql': 'SQL', 'postgresql': 'SQL', 'postgres': 'SQL',
    'mongodb': 'MongoDB', 'mongo': 'MongoDB',
    'git': 'Git', 'github': 'Git', 'gitlab': 'Git',
    'docker': 'Docker', 'containers': 'Docker',
    'kubernetes': 'Kubernetes', 'k8s': 'Kubernetes',
    'aws': 'AWS', 'amazon web services': 'AWS',
    'gcp': 'GCP', 'google cloud': 'GCP',
    'azure': 'Azure', 'microsoft azure': 'Azure',
    'figma': 'Figma',
    'rest': 'REST APIs', 'restful': 'REST APIs', 'api': 'REST APIs',
    'graphql': 'GraphQL',
    'machine learning': 'Machine Learning', 'ml': 'Machine Learning',
    'deep learning': 'Deep Learning', 'dl': 'Deep Learning',
    'tensorflow': 'TensorFlow', 'tf': 'TensorFlow',
    'pytorch': 'PyTorch', 'torch': 'PyTorch',
    'pandas': 'Pandas',
    'numpy': 'NumPy',
    'tailwind': 'Tailwind CSS', 'tailwindcss': 'Tailwind CSS',
    'next': 'Next.js', 'nextjs': 'Next.js', 'next.js': 'Next.js',
    'ci/cd': 'CI/CD', 'cicd': 'CI/CD', 'jenkins': 'CI/CD',
    'testing': 'Testing', 'jest': 'Testing', 'cypress': 'Testing',
    'responsive': 'Responsive Design', 'responsive design': 'Responsive Design',
    'linux': 'Linux', 'ubuntu': 'Linux',
    'redis': 'Redis',
    'firebase': 'Firebase',
    'power bi': 'Power BI', 'powerbi': 'Power BI',
    'tableau': 'Tableau',
    'excel': 'Excel',
    'statistics': 'Statistics', 'stats': 'Statistics',
    'data visualization': 'Data Visualization', 'dataviz': 'Data Visualization',
    'nlp': 'NLP', 'natural language processing': 'NLP',
    'computer vision': 'Computer Vision', 'cv': 'Computer Vision',
};

function normalizeSkill(skill) {
    const lower = skill.toLowerCase().trim();
    return SKILL_SYNONYMS[lower] || skill.charAt(0).toUpperCase() + skill.slice(1);
}

function extractSkillsFromText(text) {
    const skills = new Set();
    const lower = text.toLowerCase();

    Object.keys(SKILL_SYNONYMS).forEach(key => {
        const regex = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (regex.test(lower)) {
            skills.add(SKILL_SYNONYMS[key]);
        }
    });

    return Array.from(skills);
}

function extractExperienceFromText(text) {
    const experiences = [];
    const lines = text.split('\n');
    let currentExp = null;

    const expPatterns = [
        /(?:experience|work|employment|position|role)/i,
        /(?:intern|developer|engineer|analyst|designer|manager)/i,
    ];

    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;

        expPatterns.forEach(pattern => {
            if (pattern.test(trimmed) && trimmed.length > 10 && trimmed.length < 200) {
                if (currentExp) experiences.push(currentExp);
                currentExp = { title: trimmed.substring(0, 100), details: [] };
            }
        });

        if (currentExp && trimmed.startsWith('-') || trimmed.startsWith('•') || trimmed.startsWith('*')) {
            currentExp.details.push(trimmed.replace(/^[-•*]\s*/, ''));
        }
    });

    if (currentExp) experiences.push(currentExp);
    return experiences.slice(0, 5);
}

function extractProjectsFromText(text) {
    const projects = [];
    const lower = text.toLowerCase();
    const lines = text.split('\n');

    let inProjectSection = false;
    let currentProject = null;

    lines.forEach(line => {
        const trimmed = line.trim();
        if (/project/i.test(trimmed) && trimmed.length < 50) {
            inProjectSection = true;
            return;
        }

        if (inProjectSection && trimmed.length > 5 && !trimmed.startsWith('-') && !trimmed.startsWith('•')) {
            if (currentProject) projects.push(currentProject);
            currentProject = { name: trimmed.substring(0, 80), description: '' };
        }

        if (currentProject && (trimmed.startsWith('-') || trimmed.startsWith('•'))) {
            currentProject.description += trimmed.replace(/^[-•*]\s*/, '') + '. ';
        }
    });

    if (currentProject) projects.push(currentProject);
    return projects.slice(0, 6);
}

function extractEducationFromText(text) {
    const education = [];
    const lines = text.split('\n');

    const eduPatterns = [
        /(?:bachelor|master|phd|degree|university|college|diploma|certificate)/i,
        /(?:B\.?S\.?|M\.?S\.?|B\.?A\.?|M\.?A\.?|B\.?Sc|M\.?Sc|Ph\.?D)/,
    ];

    lines.forEach(line => {
        const trimmed = line.trim();
        eduPatterns.forEach(pattern => {
            if (pattern.test(trimmed) && trimmed.length > 10) {
                education.push(trimmed.substring(0, 150));
            }
        });
    });

    return [...new Set(education)].slice(0, 3);
}

export function analyzeCV(text, careerTrack) {
    return new Promise((resolve) => {
        setTimeout(() => {
            const extractedSkills = extractSkillsFromText(text);
            const experiences = extractExperienceFromText(text);
            const projects = extractProjectsFromText(text);
            const education = extractEducationFromText(text);

            // Skill match scoring
            const coreSkills = careerTrack.coreSkills;
            const optionalSkills = careerTrack.optionalSkills;
            const allTrackSkills = [...coreSkills, ...optionalSkills];

            const matchedCore = coreSkills.filter(s => extractedSkills.includes(s));
            const matchedOptional = optionalSkills.filter(s => extractedSkills.includes(s));
            const missingCore = coreSkills.filter(s => !extractedSkills.includes(s));
            const missingOptional = optionalSkills.filter(s => !extractedSkills.includes(s));

            // Score calculations
            const skillMatchScore = Math.round(
                ((matchedCore.length / coreSkills.length) * 0.75 +
                    (matchedOptional.length / Math.max(optionalSkills.length, 1)) * 0.25) * 100
            );

            const experienceScore = Math.min(100, Math.round(
                (Math.min(experiences.length, 3) / 3) * 40 +
                (Math.min(projects.length, 4) / 4) * 35 +
                (education.length > 0 ? 25 : 0)
            ));

            const wordCount = text.split(/\s+/).length;
            const hasMetrics = /\d+%|\d+\+|\$\d+|\d+ users|\d+ team/i.test(text);
            const hasActionVerbs = /(?:developed|built|designed|managed|led|created|implemented|optimized|improved|launched)/i.test(text);
            const hasSections = /(?:experience|education|skills|projects|summary)/gi.test(text);

            const cvQualityScore = Math.min(100, Math.round(
                (wordCount > 300 ? 25 : wordCount / 300 * 25) +
                (hasMetrics ? 25 : 10) +
                (hasActionVerbs ? 25 : 10) +
                (hasSections ? 25 : 10)
            ));

            const careerReadinessScore = Math.round(
                skillMatchScore * 0.4 +
                experienceScore * 0.35 +
                cvQualityScore * 0.25
            );

            const marketCompetitiveness = Math.round(
                careerReadinessScore * 0.6 +
                (matchedOptional.length / Math.max(optionalSkills.length, 1)) * 40
            );

            // Skill gap analysis
            const skillGaps = {
                critical: missingCore.map(skill => ({
                    skill,
                    severity: 'critical',
                    impact: Math.round(85 + Math.random() * 15),
                    description: `${skill} is a core requirement for ${careerTrack.title}. Missing this skill significantly impacts your competitiveness.`
                })),
                improvement: matchedCore.filter(() => Math.random() > 0.5).map(skill => ({
                    skill,
                    severity: 'improvement',
                    impact: Math.round(50 + Math.random() * 30),
                    description: `You have ${skill}, but deepening your expertise would strengthen your profile.`
                })),
                competitive: matchedOptional.map(skill => ({
                    skill,
                    severity: 'advantage',
                    impact: Math.round(60 + Math.random() * 25),
                    description: `${skill} gives you a competitive edge for ${careerTrack.title} roles.`
                })),
            };

            // Learning path generation
            const learningPaths = missingCore.map((skill, i) => ({
                skill,
                priority: i + 1,
                estimatedTime: `${Math.round(15 + Math.random() * 35)}h`,
                readinessBoost: Math.round(5 + Math.random() * 15),
                courses: getCourses(skill),
            }));

            const scores = {
                careerReadiness: careerReadinessScore,
                skillMatch: skillMatchScore,
                experience: experienceScore,
                cvQuality: cvQualityScore,
                marketCompetitiveness: marketCompetitiveness,
            };

            resolve({
                analysis: {
                    summary: generateSummary(careerReadinessScore, careerTrack.title),
                    strengths: generateStrengths(matchedCore, matchedOptional, experiences, projects),
                    weaknesses: generateWeaknesses(missingCore, experiences, projects, cvQualityScore),
                    recommendations: generateRecommendations(missingCore, skillGaps, careerTrack),
                },
                cvData: {
                    skills: extractedSkills,
                    experiences,
                    projects,
                    education,
                    wordCount,
                    hasMetrics,
                    hasActionVerbs,
                },
                scores,
                skillGaps,
                userSkills: extractedSkills,
                learningPaths,
            });
        }, 2500);
    });
}

function getCourses(skill) {
    const { default: defaultCourses, ...courses } = {
        default: [{ title: `Learn ${skill}`, provider: 'Coursera', url: '#', duration: '20h', rating: 4.5, level: 'All Levels', impact: 80 }],
    };

    const COURSE_DB = {
        'React': [
            { title: 'React - The Complete Guide', provider: 'Udemy', url: '#', duration: '48h', rating: 4.8, level: 'Beginner-Advanced', impact: 95 },
            { title: 'Epic React', provider: 'Kent C. Dodds', url: '#', duration: '20h', rating: 4.9, level: 'Intermediate', impact: 90 },
        ],
        'JavaScript': [
            { title: 'JavaScript: Complete Guide', provider: 'Udemy', url: '#', duration: '52h', rating: 4.7, level: 'Beginner-Advanced', impact: 95 },
        ],
        'Python': [
            { title: 'Python for Everybody', provider: 'Coursera', url: '#', duration: '40h', rating: 4.8, level: 'Beginner', impact: 92 },
        ],
        'TypeScript': [
            { title: 'TypeScript Deep Dive', provider: 'Frontend Masters', url: '#', duration: '12h', rating: 4.8, level: 'Intermediate', impact: 88 },
        ],
        'Node.js': [
            { title: 'Node.js Complete Guide', provider: 'Udemy', url: '#', duration: '40h', rating: 4.7, level: 'Beginner-Advanced', impact: 90 },
        ],
        'SQL': [
            { title: 'SQL Masterclass', provider: 'Udemy', url: '#', duration: '20h', rating: 4.6, level: 'Beginner', impact: 85 },
        ],
        'Docker': [
            { title: 'Docker & Kubernetes', provider: 'Udemy', url: '#', duration: '24h', rating: 4.7, level: 'Intermediate', impact: 82 },
        ],
        'Machine Learning': [
            { title: 'ML Specialization', provider: 'Coursera', url: '#', duration: '60h', rating: 4.9, level: 'Intermediate', impact: 95 },
        ],
    };

    return COURSE_DB[skill] || defaultCourses;
}

function generateSummary(score, trackTitle) {
    if (score >= 80) return `Excellent profile for ${trackTitle}. You demonstrate strong alignment with industry requirements and have a competitive skill set. Focus on refining your existing skills and gaining deeper expertise.`;
    if (score >= 60) return `Good foundation for ${trackTitle}. You have several key skills in place, but there are important gaps to address. With targeted learning, you can significantly improve your market readiness.`;
    if (score >= 40) return `Developing profile for ${trackTitle}. While you have some relevant skills, there are critical gaps that need attention. A structured learning plan will help accelerate your career readiness.`;
    return `Early-stage profile for ${trackTitle}. Your current skill set has limited overlap with the requirements. Focus on building core competencies through foundational courses and hands-on projects.`;
}

function generateStrengths(matchedCore, matchedOptional, experiences, projects) {
    const strengths = [];
    if (matchedCore.length > 0) strengths.push(`Strong foundation in core skills: ${matchedCore.join(', ')}`);
    if (matchedOptional.length > 0) strengths.push(`Competitive edge with: ${matchedOptional.join(', ')}`);
    if (experiences.length > 0) strengths.push(`Practical experience demonstrated through ${experiences.length} role(s)`);
    if (projects.length > 0) strengths.push(`Hands-on project experience (${projects.length} project${projects.length > 1 ? 's' : ''})`);
    if (strengths.length === 0) strengths.push('Motivated to learn and grow in your chosen career path');
    return strengths;
}

function generateWeaknesses(missingCore, experiences, projects, cvQuality) {
    const weaknesses = [];
    if (missingCore.length > 0) weaknesses.push(`Missing critical skills: ${missingCore.slice(0, 4).join(', ')}`);
    if (experiences.length < 2) weaknesses.push('Limited professional experience documented');
    if (projects.length < 3) weaknesses.push('Could benefit from more portfolio projects');
    if (cvQuality < 60) weaknesses.push('CV structure and content could be significantly improved');
    return weaknesses;
}

function generateRecommendations(missingCore, skillGaps, careerTrack) {
    const recs = [];
    if (missingCore.length > 0) {
        recs.push(`Prioritize learning: ${missingCore.slice(0, 3).join(', ')} — these are critical for ${careerTrack.title}`);
    }
    recs.push('Add quantifiable metrics to your experience descriptions (e.g., "improved performance by 30%")');
    recs.push('Build 2-3 portfolio projects that showcase your technical abilities');
    recs.push('Use strong action verbs and industry keywords throughout your CV');
    if (skillGaps.critical.length > 3) {
        recs.push('Consider a structured bootcamp or specialization course to rapidly close skill gaps');
    }
    return recs;
}

export function enhanceCV(cvData, careerTrack) {
    return new Promise((resolve) => {
        setTimeout(() => {
            const enhanced = {
                summary: `Results-driven ${careerTrack.title} with expertise in ${cvData.skills.slice(0, 4).join(', ')}. Proven ability to deliver high-quality solutions through ${cvData.projects.length || 'multiple'} impactful projects. Seeking to leverage technical skills and passion for technology to drive innovation and deliver exceptional user experiences.`,

                skills: {
                    core: cvData.skills.filter(s => careerTrack.coreSkills.includes(s)),
                    additional: cvData.skills.filter(s => !careerTrack.coreSkills.includes(s)),
                    suggested: careerTrack.coreSkills.filter(s => !cvData.skills.includes(s)).slice(0, 3),
                },

                experiences: cvData.experiences.map(exp => ({
                    ...exp,
                    enhanced: exp.title,
                    details: exp.details.map(d => enhanceDescription(d)),
                })),

                projects: cvData.projects.map(proj => ({
                    ...proj,
                    enhanced: proj.name,
                    description: enhanceProjectDescription(proj.description, cvData.skills),
                })),

                education: cvData.education,

                improvements: [
                    'Added professional summary with strategic keywords',
                    'Restructured skills section for ATS optimization',
                    'Enhanced experience descriptions with action verbs and metrics',
                    'Improved project descriptions with technical depth',
                    'Added strategic keywords for target role',
                    'Optimized formatting for ATS compatibility',
                ],

                atsScore: Math.round(75 + Math.random() * 20),

                keywords: [...careerTrack.coreSkills.slice(0, 5), 'problem-solving', 'team collaboration', 'agile methodology'],
            };

            resolve(enhanced);
        }, 2000);
    });
}

function enhanceDescription(text) {
    const actionVerbs = ['Developed', 'Implemented', 'Designed', 'Optimized', 'Led', 'Built', 'Created', 'Managed'];
    const verb = actionVerbs[Math.floor(Math.random() * actionVerbs.length)];

    if (/^[a-z]/.test(text)) {
        text = text.charAt(0).toUpperCase() + text.slice(1);
    }

    if (!/\d/.test(text)) {
        const metrics = [', resulting in 25% improvement', ', impacting 1000+ users', ', reducing load time by 40%'];
        text += metrics[Math.floor(Math.random() * metrics.length)];
    }

    return text;
}

function enhanceProjectDescription(text, skills) {
    if (!text) return `Built using ${skills.slice(0, 3).join(', ')}. Implemented core features with focus on performance and user experience.`;
    return `${text} Leveraged ${skills.slice(0, 2).join(' and ')} to deliver a scalable solution with measurable impact.`;
}

export function generateChatResponse(message, state) {
    return new Promise((resolve) => {
        setTimeout(() => {
            const lower = message.toLowerCase();
            let response = '';

            if (lower.includes('score') || lower.includes('readiness')) {
                if (state.scores) {
                    response = `Your current Career Readiness Score is **${state.scores.careerReadiness}%**.\n\n` +
                        `Here's the breakdown:\n` +
                        `• Skill Match: ${state.scores.skillMatch}%\n` +
                        `• Experience: ${state.scores.experience}%\n` +
                        `• CV Quality: ${state.scores.cvQuality}%\n` +
                        `• Market Competitiveness: ${state.scores.marketCompetitiveness}%\n\n` +
                        `Would you like specific recommendations to improve any of these areas?`;
                } else {
                    response = 'Upload your CV first so I can analyze your career readiness score. Head to the CV Analysis section to get started!';
                }
            } else if (lower.includes('skill') || lower.includes('gap') || lower.includes('learn')) {
                if (state.skillGaps) {
                    const critical = state.skillGaps.critical.map(g => g.skill).join(', ');
                    response = `Based on your analysis, here are your critical skill gaps: **${critical || 'None identified'}**.\n\n` +
                        `I recommend starting with the highest-impact skill first. Check the Learning Paths section for curated course recommendations for each skill.`;
                } else {
                    response = 'I need to analyze your CV first to identify skill gaps. Upload your CV to get started with a personalized skill assessment!';
                }
            } else if (lower.includes('cv') || lower.includes('resume') || lower.includes('improve')) {
                response = `Here are my top CV improvement tips:\n\n` +
                    `1. **Use action verbs** - Start bullets with "Developed," "Led," "Optimized"\n` +
                    `2. **Add metrics** - Quantify your achievements (e.g., "improved by 30%")\n` +
                    `3. **ATS keywords** - Include relevant technical terms from job descriptions\n` +
                    `4. **Project impact** - Describe the WHY and RESULT, not just what you did\n` +
                    `5. **Clean format** - Use consistent formatting and proper sections\n\n` +
                    `Try the AI CV Enhancement feature for an automated professional rewrite!`;
            } else if (lower.includes('career') || lower.includes('path') || lower.includes('track')) {
                response = `GradLink supports multiple career tracks including Frontend Developer, Backend Developer, Full Stack Developer, Data Analyst, Data Scientist, UI/UX Designer, DevOps Engineer, and Mobile Developer.\n\n` +
                    `Each track has defined core skills, optional skills, and experience benchmarks. ${state.selectedCareerTrack ? `You're currently on the **${state.selectedCareerTrack.title}** track.` : 'Select a career track in your profile to get personalized guidance!'}\n\n` +
                    `Need help choosing? Tell me about your interests and I can suggest a track!`;
            } else if (lower.includes('hello') || lower.includes('hi') || lower.includes('hey')) {
                response = `Hey there! 👋 I'm your AI Career Advisor. I can help you with:\n\n` +
                    `• **Score insights** - Understanding your career readiness\n` +
                    `• **Skill gaps** - Identifying what to learn next\n` +
                    `• **CV tips** - Improving your resume\n` +
                    `• **Career paths** - Choosing the right direction\n` +
                    `• **Next steps** - Actionable recommendations\n\n` +
                    `What would you like to explore?`;
            } else if (lower.includes('next') || lower.includes('recommend') || lower.includes('step')) {
                if (state.scores) {
                    const weakest = Object.entries(state.scores).sort((a, b) => a[1] - b[1])[0];
                    response = `Based on your profile, here's your priority action plan:\n\n` +
                        `1. **Focus on ${weakest[0]}** (currently ${weakest[1]}%) - This is your biggest opportunity\n` +
                        `2. **Complete 1-2 courses** from your Learning Path\n` +
                        `3. **Build a portfolio project** showcasing your skills\n` +
                        `4. **Update your CV** with the AI Enhancement tool\n` +
                        `5. **Re-analyze** to track your improvement\n\n` +
                        `Consistency is key — even 30 minutes of daily learning compounds!`;
                } else {
                    response = `Here's how to get started with GradLink:\n\n` +
                        `1. **Select a career track** that aligns with your goals\n` +
                        `2. **Upload your CV** for AI analysis\n` +
                        `3. **Review your scores** and skill gaps\n` +
                        `4. **Follow the learning path** we create for you\n` +
                        `5. **Track your growth** over time\n\n` +
                        `Ready to begin? Head to the CV Analysis section!`;
                }
            } else {
                response = `Great question! While I'm focused on career guidance, here's what I can specifically help with:\n\n` +
                    `• Explaining your career readiness scores\n` +
                    `• Recommending next steps for growth\n` +
                    `• Providing CV improvement tips\n` +
                    `• Suggesting learning resources\n` +
                    `• Guiding your career path choice\n\n` +
                    `Try asking about your scores, skills, or career path!`;
            }

            resolve(response);
        }, 800);
    });
}
