/**
 * Learning Paths AI service — wraps Ollama with prompts that:
 *   - Suggest 4–5 courses for a skill across major platforms (NO URLs)
 *   - Generate a 6–10 topic checklist for a specific course title + platform
 *
 * Every prompt asks for JSON-only output. We still defensively extract JSON
 * because local LLMs occasionally wrap responses in prose or ``` fences.
 */

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';
const DEFAULT_MODEL = process.env.OLLAMA_RECRUITER_MODEL || 'gradlink-recruiter';

const PLATFORMS = ['Udemy', 'Coursera', 'YouTube', 'freeCodeCamp', 'LinkedIn Learning'];

export class OllamaUnavailableError extends Error {
    constructor(message, { cause } = {}) {
        super(message);
        this.name = 'OllamaUnavailableError';
        this.cause = cause;
    }
}

/**
 * Low-level Ollama call. Pins format: 'json' when supported so the local model
 * is constrained to emit valid JSON, and falls back to defensive extraction
 * for older Ollama versions that ignore the flag.
 */
async function callOllamaJson(prompt, { timeoutMs = 60000, maxTokens = 700 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: DEFAULT_MODEL,
                prompt,
                stream: false,
                format: 'json',                       // Ollama ≥ 0.1.32 enforces JSON
                options: { temperature: 0.2, num_predict: maxTokens },
            }),
            signal: controller.signal,
        });
        if (!res.ok) {
            const body = await res.text().catch(() => '');
            throw new OllamaUnavailableError(`Ollama responded ${res.status}: ${body.slice(0, 200)}`);
        }
        const data = await res.json().catch(() => {
            throw new OllamaUnavailableError('Ollama returned non-JSON envelope');
        });
        const text = (data?.response || '').trim();
        if (!text) throw new OllamaUnavailableError('Ollama returned an empty response');
        return text;
    } catch (err) {
        if (err instanceof OllamaUnavailableError) throw err;
        if (err?.name === 'AbortError') {
            throw new OllamaUnavailableError(`Ollama timed out after ${timeoutMs}ms`, { cause: err });
        }
        if (/ECONNREFUSED|fetch failed|network/i.test(err?.message || '')) {
            throw new OllamaUnavailableError(`Ollama is not reachable at ${OLLAMA_BASE}`, { cause: err });
        }
        throw new OllamaUnavailableError(err?.message || 'Ollama request failed', { cause: err });
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Defensive JSON parser — Ollama is configured for JSON output but local models
 * sometimes still wrap with ```json fences, a preamble like "Sure, here it is:",
 * or trailing text. Strip those, then try to parse the largest balanced object.
 */
export function extractJson(text) {
    if (!text || typeof text !== 'string') return null;
    let candidate = text.trim();
    // Strip markdown code fences (```json ... ``` or ``` ... ```)
    candidate = candidate.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    // Fast path
    try { return JSON.parse(candidate); } catch { /* fall through */ }
    // Find the first `{` or `[` and the matching closing brace by counting depth
    const startIdx = candidate.search(/[\{\[]/);
    if (startIdx === -1) return null;
    const open = candidate[startIdx];
    const close = open === '{' ? '}' : ']';
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIdx; i < candidate.length; i++) {
        const ch = candidate[i];
        if (escaped) { escaped = false; continue; }
        if (ch === '\\') { escaped = true; continue; }
        if (ch === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (ch === open) depth++;
        else if (ch === close) {
            depth--;
            if (depth === 0) {
                const slice = candidate.slice(startIdx, i + 1);
                try { return JSON.parse(slice); } catch { return null; }
            }
        }
    }
    return null;
}

const SUGGEST_PROMPT = (skill) => `You are a learning advisor.

Suggest 4 to 5 popular real courses that teach the skill "${skill}".
Pick from these platforms: ${PLATFORMS.join(', ')}.

STRICT RULES:
- Return ONE JSON object only, no prose, no markdown.
- Schema: { "suggestions": [ { "title": string, "platform": string } ] }
- "platform" MUST be exactly one of: ${PLATFORMS.join(' | ')}.
- Course titles must be plausible real courses (or generic names if you are unsure).
- DO NOT include any URLs, links, prices, or ratings — only "title" and "platform".
- Do not repeat the same course title twice.

Example: {"suggestions":[{"title":"Docker Mastery: with Kubernetes +Swarm from a Docker Captain","platform":"Udemy"},{"title":"Docker for Developers","platform":"YouTube"}]}

Now respond for the skill "${skill}".`;

const CHECKLIST_PROMPT = (title, platform) => `You are a learning planner.

Build a study checklist for someone taking this specific course:
  Course title: "${title}"
  Platform: ${platform}

STRICT RULES:
- Return ONE JSON object only, no prose, no markdown.
- Schema: { "checklist": [ { "text": string } ] }
- Exactly 6 to 10 items.
- Each "text" is a short topic / chapter / milestone the course covers (5–80 chars).
- Topics MUST reflect what THIS course teaches based on its title — not generic advice.
- Use action-oriented phrasing where natural ("Build a multi-container app", "Pass the practice exam").
- Do NOT include URLs, course numbers, or platform names inside the topics.

Example: {"checklist":[{"text":"Set up Docker Desktop locally"},{"text":"Build your first Dockerfile"}]}

Now respond for the course "${title}" on ${platform}.`;

/**
 * Public: ask Ollama for 4–5 course suggestions for a skill.
 * Always returns a non-empty array of {title, platform}, or throws.
 */
export async function suggestCoursesForSkill(skill) {
    const cleanSkill = String(skill || '').trim();
    if (!cleanSkill) throw new Error('skill is required');
    const raw = await callOllamaJson(SUGGEST_PROMPT(cleanSkill), { maxTokens: 600 });
    const parsed = extractJson(raw);
    const list = Array.isArray(parsed?.suggestions) ? parsed.suggestions : [];

    const allowed = new Set(PLATFORMS.map((p) => p.toLowerCase()));
    const seen = new Set();
    const sanitized = [];
    for (const item of list) {
        const title = String(item?.title || '').trim();
        const platformRaw = String(item?.platform || '').trim();
        if (!title || !platformRaw) continue;
        // Normalize platform to one of the canonical names
        const normalized = PLATFORMS.find((p) => p.toLowerCase() === platformRaw.toLowerCase())
            || PLATFORMS.find((p) => platformRaw.toLowerCase().includes(p.toLowerCase()));
        if (!normalized) continue;
        const key = `${title.toLowerCase()}::${normalized}`;
        if (seen.has(key)) continue;
        seen.add(key);
        sanitized.push({ title, platform: normalized });
        if (sanitized.length >= 5) break;
    }
    if (!sanitized.length) {
        throw new Error('No usable course suggestions in Ollama output');
    }
    return sanitized;
}

/**
 * Public: ask Ollama for a 6–10 topic checklist for a specific course.
 * Returns a non-empty array of { id, text, completed: false }, or throws.
 */
export async function generateChecklistForCourse(title, platform) {
    const cleanTitle = String(title || '').trim();
    const cleanPlatform = String(platform || '').trim();
    if (!cleanTitle || !cleanPlatform) throw new Error('title and platform are required');

    const raw = await callOllamaJson(CHECKLIST_PROMPT(cleanTitle, cleanPlatform), { maxTokens: 800 });
    const parsed = extractJson(raw);
    const list = Array.isArray(parsed?.checklist) ? parsed.checklist : [];

    const seen = new Set();
    const checklist = [];
    for (const item of list) {
        const text = String(item?.text || item || '').trim();
        if (!text || text.length > 200) continue;
        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        checklist.push({
            id: `t_${checklist.length + 1}_${Math.random().toString(36).slice(2, 8)}`,
            text,
            completed: false,
        });
        if (checklist.length >= 10) break;
    }
    if (checklist.length < 3) {
        throw new Error('Ollama returned too few checklist items');
    }
    return checklist;
}

export const SUPPORTED_PLATFORMS = PLATFORMS;
