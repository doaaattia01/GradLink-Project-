/**
 * Ollama Service — Connects GradLink to the local Ollama LLM
 * Uses the custom 'gradlink-recruiter' model for autonomous scouting
 */

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';
const RECRUITER_MODEL = process.env.OLLAMA_RECRUITER_MODEL || 'gradlink-recruiter';

function normalizeOllamaServiceError(error, model) {
    const rawMessage = error?.message || 'Unknown Ollama error';

    if (error?.name === 'AbortError') return `Ollama timed out while using model "${model}".`;
    if (/ECONNREFUSED|fetch failed|Failed to fetch|network/i.test(rawMessage)) {
        return `Ollama server is not reachable at ${OLLAMA_BASE}.`;
    }
    if (/model.*not found|pull model|404/i.test(rawMessage)) {
        return `Ollama model "${model}" was not found.`;
    }
    if (/empty response/i.test(rawMessage)) {
        return `Ollama model "${model}" returned an empty response.`;
    }
    if (/json|unexpected token|invalid/i.test(rawMessage)) {
        return `Ollama returned an invalid response format for model "${model}".`;
    }
    return `Ollama request failed for model "${model}".`;
}

/**
 * Call the Ollama API to generate text
 */
async function ollamaGenerate(model, prompt, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000); // 60s timeout

    try {
        const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                prompt,
                stream: false,
                options: {
                    temperature: options.temperature ?? 0.3,
                    num_predict: options.maxTokens ?? 500,
                },
            }),
            signal: controller.signal,
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Ollama error ${res.status}: ${errText}`);
        }

        let data;
        try {
            data = await res.json();
        } catch {
            throw new Error('Ollama returned invalid JSON');
        }
        const text = data.response?.trim() || '';
        if (!text) {
            throw new Error('Ollama returned empty response');
        }
        return text;
    } finally {
        clearTimeout(timeout);
    }
}

/**
 * Check if Ollama is running and the recruiter model is available
 */
export async function checkOllamaHealth() {
    try {
        const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return { available: false, reason: 'Ollama not responding' };

        const data = await res.json();
        const models = data.models?.map(m => m.name) || [];
        const hasRecruiter = models.some(m => m.startsWith(RECRUITER_MODEL));

        return {
            available: true,
            recruiterModelReady: hasRecruiter,
            models,
            reason: hasRecruiter ? 'Ready' : `Model '${RECRUITER_MODEL}' not found. Run: ollama create ${RECRUITER_MODEL} -f Modelfile.recruiter`,
        };
    } catch (err) {
        return { available: false, reason: normalizeOllamaServiceError(err, RECRUITER_MODEL) };
    }
}

/**
 * Generate a personalized recruiter outreach message for a candidate
 */
export async function generateOutreachMessage(candidateData, jobData) {
    const prompt = `You are writing a recruiter outreach message.

CANDIDATE PROFILE:
- Name: ${candidateData.name}
- Skills: ${candidateData.skills?.join(', ') || 'Not specified'}
- Career Level: ${candidateData.level || 'Not specified'}
- Career Track: ${candidateData.careerTrack || 'Not specified'}
- Match Score with this Job: ${candidateData.matchScore || 0}%
${candidateData.interviewScore ? `- Practical Interview Score: ${candidateData.interviewScore}%` : ''}
${candidateData.interviewPassed ? '- ✅ Passed the Practical Interview' : ''}

JOB DETAILS:
- Position: ${jobData.title}
- Company: ${jobData.companyName || 'Our company'}
- Required Skills: ${jobData.requiredSkills?.join(', ') || 'General'}
- Experience Level: ${jobData.experienceLevel}
- Location: ${jobData.location || 'Not specified'} (${jobData.locationType || 'Not specified'})

Write a short, professional, personalized outreach message (under 120 words) to this candidate. Reference their specific skills and scores. End with a clear CTA to skip the technical screen and schedule a call with the hiring manager.`;

    try {
        const message = await ollamaGenerate(RECRUITER_MODEL, prompt);
        if (!message || message.length < 20) {
            throw new Error('Ollama returned empty or too-short response');
        }
        return { success: true, message, source: 'ollama' };
    } catch (err) {
        console.warn('⚠️ Ollama outreach generation failed, using template fallback:', err.message);
        return generateFallbackMessage(candidateData, jobData);
    }
}

/**
 * Fallback template when Ollama is unavailable
 */
function generateFallbackMessage(candidate, job) {
    const name = candidate.name?.split(' ')[0] || 'there';
    const company = job.companyName || 'our company';
    const role = job.title || 'this role';
    const topSkills = candidate.skills?.slice(0, 3).join(', ') || 'your technical skills';

    let message = `Hi ${name},\n\n`;
    message += `I'm reaching out from ${company} because your profile stood out for our ${role} position. `;
    message += `Your expertise in ${topSkills} aligns perfectly with what we need`;

    if (candidate.matchScore) {
        message += ` — you matched at ${candidate.matchScore}%`;
    }
    if (candidate.interviewScore) {
        message += `, and your practical interview score of ${candidate.interviewScore}% is impressive`;
    }
    message += '.\n\n';

    message += `We'd love to skip the standard technical screen and have you speak directly with our hiring manager. `;
    message += `Would you be open to a quick 20-minute call this week?\n\n`;
    message += `Looking forward to hearing from you!\n`;
    message += `— The ${company} Hiring Team`;

    return { success: true, message, source: 'fallback' };
}

/**
 * Score how well a candidate matches a job (for autonomous scouting)
 */
export function calculateCandidateJobMatch(candidateSkills, jobSkills) {
    if (!jobSkills?.length || !candidateSkills?.length) return 0;

    const normalize = (s) => s.toLowerCase().trim();
    const normalizedJobSkills = jobSkills.map(normalize);
    const normalizedCandidateSkills = candidateSkills.map(normalize);

    let matchCount = 0;
    for (const jobSkill of normalizedJobSkills) {
        const matched = normalizedCandidateSkills.some(cs =>
            cs.includes(jobSkill) || jobSkill.includes(cs)
        );
        if (matched) matchCount++;
    }

    return Math.round((matchCount / normalizedJobSkills.length) * 100);
}
