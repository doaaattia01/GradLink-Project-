import JSZip from 'jszip';
import { jsPDF } from 'jspdf';

export const CV_TEMPLATE_OPTIONS = [
    {
        id: 'executive',
        name: 'Executive',
        accent: '#1B2A4A',
        headingFont: 'Playfair Display',
        bodyFont: 'Source Sans 3',
        description: 'Formal, spacious, and polished for senior-looking applications.',
        thumbnail: '/thumbnails/executive.svg',
    },
    {
        id: 'modern',
        name: 'Modern',
        accent: '#2D6A5F',
        headingFont: 'DM Sans',
        bodyFont: 'DM Sans',
        description: 'Minimal and contemporary with clean hierarchy and generous spacing.',
        thumbnail: '/thumbnails/modern.svg',
    },
    {
        id: 'compact',
        name: 'Compact',
        accent: '#3D3530',
        headingFont: 'IBM Plex Sans',
        bodyFont: 'IBM Plex Sans',
        description: 'Dense but readable for candidates with deeper histories.',
        thumbnail: '/thumbnails/compact.svg',
    },
    {
        id: 'sentinel',
        name: 'Sentinel',
        accent: '#0A1628',
        secondaryAccent: '#C9A84C',
        headingFont: 'Inter',
        bodyFont: 'Inter',
        description: 'Sharp, authoritative two-column layout with navy header and gold accent.',
        category: 'Professional',
        renderType: 'html',
        thumbnail: '/thumbnails/sentinel.svg',
    },
    {
        id: 'jack-ryan',
        name: 'Jack Ryan',
        accent: '#000000',
        headingFont: 'Inter',
        bodyFont: 'Inter',
        description: 'Classic ATS-optimized LaTeX resume. Clean single-column format trusted by top recruiters.',
        category: 'Professional',
        renderType: 'latex',
        thumbnail: '/thumbnails/jack-ryan.svg',
    },
];

// ===== Skills taxonomy =====
// One source of truth for the four professional-skill categories every
// template renders, every form input captures, and every server route stores.
// Order matters — it's the order of rendering.
export const SKILL_CATEGORIES = [
    { key: 'languages',   label: 'Languages' },
    { key: 'frameworks',  label: 'Frameworks & Libraries & Tools' },
    { key: 'coreSkills',  label: 'Core Skills' },
    { key: 'otherSkills', label: 'Other Skills' },
];
const SKILL_CATEGORY_LABEL_TO_KEY = SKILL_CATEGORIES.reduce((acc, c) => {
    acc[c.label.toLowerCase()] = c.key;
    return acc;
}, {});

// Parse the value the builder form stores for one skill category. Accepts a
// comma-separated string or an array; returns a clean array of trimmed items.
export function parseSkillInput(value) {
    if (Array.isArray(value)) return value.map((s) => String(s).trim()).filter(Boolean);
    if (typeof value !== 'string') return [];
    return value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

// Build the canonical skillGroups array from whatever a CV record holds.
// Handles three shapes:
//   1. The new structured form { languages: 'a, b', frameworks: '...', ... }
//   2. A pre-built skillGroups array
//   3. The legacy { core: [...], additional: [...] } shape — funnelled into
//      "Core Skills" / "Other Skills" so old records still render with category labels.
export function normalizeSkillGroups(source) {
    if (!source) return [];

    if (Array.isArray(source)) {
        return source
            .map((g) => {
                const rawLabel = String(g?.category || g?.label || '').trim();
                const items = parseSkillInput(g?.items);
                if (!items.length) return null;
                // Map any incoming label to one of the four canonical labels when possible
                const matchedKey = SKILL_CATEGORY_LABEL_TO_KEY[rawLabel.toLowerCase()];
                const category = matchedKey
                    ? SKILL_CATEGORIES.find((c) => c.key === matchedKey).label
                    : (rawLabel || 'Core Skills');
                return { category, items };
            })
            .filter(Boolean);
    }

    if (typeof source === 'object') {
        // The form's keyed-input shape
        if (SKILL_CATEGORIES.some((c) => c.key in source)) {
            return SKILL_CATEGORIES
                .map((c) => ({ category: c.label, items: parseSkillInput(source[c.key]) }))
                .filter((g) => g.items.length);
        }
        // Legacy { core, additional } → split into Core Skills / Other Skills
        const groups = [];
        const core = parseSkillInput(source.core);
        const additional = parseSkillInput(source.additional);
        if (core.length) groups.push({ category: 'Core Skills', items: core });
        if (additional.length) groups.push({ category: 'Other Skills', items: additional });
        return groups;
    }

    // String → all into Core Skills
    const flat = parseSkillInput(source);
    return flat.length ? [{ category: 'Core Skills', items: flat }] : [];
}

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function cleanSentence(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

// Split a description string into bullets ONLY on newlines / explicit bullet
// markers. We used to split on `-` too, which destroyed compound words like
// "250-hour" and "hands-on" — turning one sentence into 4 broken fragments.
function toBulletList(value = '') {
    return String(value || '')
        .split(/\n|•|·|‣|◦/)
        .map((part) => cleanSentence(part.replace(/^[\s\-*]+/, '')))
        .filter(Boolean);
}

// Defensive scrubber for bullets that were ALREADY mangled by the old pipeline
// and stored in MongoDB. The old code prepended "Delivered " / "Designed " /
// "Managed " / "Developed " then lowercased the next word. We strip that prefix
// and restore the capitalization so old records render as normal sentences
// without the user needing to re-upload their CV.
function stripBogusActionPrefix(text) {
    const m = /^(Delivered|Designed|Developed|Managed)\s+([a-z])/.exec(text);
    if (!m) return text;
    const rest = text.slice(m[0].length);
    return m[2].toUpperCase() + rest;
}

// Words that commonly form the SECOND half of a hyphenated compound. A bullet
// starting with one of these is almost certainly a fragment broken off by the
// old hyphen splitter, not a real sentence.
const COMPOUND_SECOND_HALVES = /^(Hour|Hours|Day|Days|Week|Weeks|Year|Years|Month|Months|Minute|Minutes|Second|Seconds|On|Off|Time|Based|Oriented|Driven|Focused|Ready|Friendly|Related|Like|Type|Style|Wise|Sized|Long|Short|High|Low|Hand|Hands|End|Sided|Free|Centric|Specific|Heavy|Light|Strong|Aware|Conscious|Bound|Bearing|Resistant|Line|Lines|Side|Sides|Level|Up|Down|Out|In|Over|Under|Through|Across|Wide|Sharp|Soft|Hard|First|Last)\b/i;

// Words that commonly form the FIRST half of a hyphenated compound. When the
// previous bullet ends with one of these, a single-word follow-up bullet is
// almost certainly the second half that was broken off.
const COMPOUND_FIRST_HALVES = /(blue|red|green|white|black|gray|grey|real|long|high|low|fast|slow|well|open|closed|self|cross|multi|hands|user|customer|client|team|industry|world|brand|product|enterprise|business|data|tech|over|under|near|far|all|full|part|first|last|second|third|left|right|top|bottom|inside|outside|front|back|side|state|free|fine|coarse|deep|broad|big|small|hot|cold|warm|cool|hard|soft|new|old|sharp|smart|safe|fault|cost|cloud|web|mobile|micro|macro|nano|bio|geo|eco|info|cyber|net|sub|super|hyper|inter|intra|trans|ultra|pre|post|re|un|non|anti|log|command|tool|system|risk|threat|server|client|service|process|workflow|task|event|action)$/i;

// Re-merge consecutive bullets that look like they were broken off the same
// sentence by the old hyphen splitter. The original hyphens cannot be
// recovered, so we re-join with spaces — the meaning is restored even if
// "250-hour" becomes "250 hour".
function rejoinHyphenSplitFragments(details) {
    if (!Array.isArray(details) || details.length < 2) return details;

    const stripEnd = (s) => String(s || '').replace(/[.!?]+$/, '').trim();
    const looksLikeContinuation = (current, previous) => {
        const cur = stripEnd(current);
        if (!cur) return false;
        if (/^[a-z]/.test(cur)) return true;                  // starts lowercase
        if (COMPOUND_SECOND_HALVES.test(cur)) return true;    // common compound second halves
        // A single-word follow-up is treated as a continuation when the
        // previous bullet's last word is a typical compound first-half.
        const words = cur.split(/\s+/);
        if (words.length === 1) {
            const prevLast = stripEnd(previous).split(/\s+/).slice(-1)[0] || '';
            if (COMPOUND_FIRST_HALVES.test(prevLast)) return true;
        }
        return false;
    };

    const result = [];
    for (const item of details) {
        if (result.length === 0) {
            result.push(item);
            continue;
        }
        const prev = result[result.length - 1];
        if (!looksLikeContinuation(item, prev)) {
            result.push(item);
            continue;
        }
        const head = stripEnd(prev);
        const tail = stripEnd(item);
        const tailJoined = tail.charAt(0).toLowerCase() + tail.slice(1);
        result[result.length - 1] = `${head} ${tailJoined}.`;
    }
    return result;
}

// Pass-through: trust the user's wording, just ensure a trailing period.
// Previously this prepended "Delivered" / "Designed" / "Managed" / "Developed"
// to anything that didn't already start with one of those verbs, and lowercased
// the first letter — which produced garbage like "Delivered completed an
// intensive 250.".
function ensureActionBullet(text = '' /* , fallbackContext */) {
    const cleaned = stripBogusActionPrefix(cleanSentence(text));
    if (!cleaned) return '';
    return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function formatExperienceItems(experiences = []) {
    return experiences
        .map((experience) => {
            const title = cleanSentence(experience.title);
            const company = cleanSentence(experience.company);
            const duration = cleanSentence(experience.duration);
            const location = cleanSentence(experience.location);
            const sourceDetails = Array.isArray(experience.details) && experience.details.length
                ? experience.details
                : toBulletList(experience.description || experience.original || experience.enhanced);
            const cleaned = sourceDetails.map((d) => ensureActionBullet(d)).filter(Boolean);
            const details = rejoinHyphenSplitFragments(cleaned);

            if (!title && !company && !details.length) return null;
            return {
                title,
                company,
                duration,
                location,
                details,
            };
        })
        .filter(Boolean);
}

function formatProjectItems(projects = []) {
    return projects
        .map((project) => {
            const name = cleanSentence(project.name);
            const baseDetails = Array.isArray(project.details) && project.details.length
                ? project.details
                : toBulletList(project.description || project.enhanced || project.original);
            const cleaned = baseDetails.map((d) => ensureActionBullet(d)).filter(Boolean);
            const details = rejoinHyphenSplitFragments(cleaned);
            // Accept techStack as array OR string, and fall back to the legacy
            // `tech` field name the builder form uses.
            const techSource = project.techStack ?? project.tech ?? project.technologies;
            const techStack = Array.isArray(techSource)
                ? techSource.map(cleanSentence).filter(Boolean).join(', ')
                : cleanSentence(techSource);
            const year = cleanSentence(project.year || project.period);

            if (!name && !details.length) return null;
            return { name, details, techStack, year, link: cleanSentence(project.link) };
        })
        .filter(Boolean);
}

// Exposed so the LaTeX (Jack Ryan) payload builder can apply the same
// rejoin step to the raw details it pulls straight from state.enhancedCV.
export { rejoinHyphenSplitFragments, ensureActionBullet };

export function buildCvViewModel(cv = {}, user = {}, templateId = 'modern') {
    const skills = [...new Set([...(cv.skills?.core || []), ...(cv.skills?.additional || [])].map(cleanSentence).filter(Boolean))];
    const experiences = formatExperienceItems(cv.experiences || []);
    const projects = formatProjectItems(cv.projects || []);
    const education = (cv.education || []).map(cleanSentence).filter(Boolean);
    const certifications = (cv.certifications || []).map(cleanSentence).filter(Boolean);
    const summary = cleanSentence(cv.summary);
    const template = CV_TEMPLATE_OPTIONS.find((item) => item.id === templateId) || CV_TEMPLATE_OPTIONS[1];

    // Optional fields used by templates that surface them (e.g. Sentinel). Other
    // templates simply ignore the extra keys, so this is non-breaking.
    const jobTitle = cleanSentence(cv.jobTitle || cv.personalInfo?.jobTitle || user.jobTitle);
    const portfolio = cleanSentence(cv.contact?.portfolio || cv.personalInfo?.portfolio || user.portfolio);
    const languages = Array.isArray(cv.languages)
        ? cv.languages.map((l) => {
            if (typeof l === 'string') return cleanSentence(l);
            const name = cleanSentence(l.language || l.name);
            const proficiency = cleanSentence(l.proficiency);
            return [name, proficiency].filter(Boolean).join(' — ');
        }).filter(Boolean)
        : [];
    // Canonical four-category skill groups every template renders.
    // normalizeSkillGroups handles the form shape, the legacy { core, additional }
    // shape, and an already-built array — funnelling everything into the four
    // official labels so renderers don't have to think about it.
    const skillGroups = normalizeSkillGroups(cv.skillGroups || cv.skills)
        .map((g) => ({
            label: g.category,
            items: g.items.map(cleanSentence).filter(Boolean),
        }))
        .filter((g) => g.items.length);

    return {
        template,
        name: cleanSentence(user.name),
        jobTitle,
        contact: [
            cleanSentence(cv.contact?.email || user.email),
            cleanSentence(cv.contact?.phone || user.phone),
            cleanSentence(cv.contact?.linkedin || user.linkedin),
            cleanSentence(cv.contact?.location || user.location),
            portfolio,
        ].filter(Boolean),
        summary,
        experiences,
        projects,
        education,
        skills,
        skillGroups,
        certifications,
        languages,
    };
}

export function getCvTextContent(viewModel) {
    return [
        viewModel.name,
        viewModel.contact.join(' | '),
        viewModel.summary ? `Summary\n${viewModel.summary}` : '',
        viewModel.experiences.length ? `Experience\n${viewModel.experiences.map((item) => [item.title, item.company, item.duration, ...(item.details || [])].filter(Boolean).join('\n')).join('\n')}` : '',
        viewModel.education.length ? `Education\n${viewModel.education.join('\n')}` : '',
        viewModel.skills.length ? `Skills\n${viewModel.skills.join(', ')}` : '',
        viewModel.certifications.length ? `Certifications\n${viewModel.certifications.join('\n')}` : '',
        viewModel.projects.length ? `Projects\n${viewModel.projects.map((item) => [item.name, ...(item.details || [])].join('\n')).join('\n')}` : '',
    ].filter(Boolean).join('\n\n');
}

export function buildCvStyles(templateId = 'modern') {
    const template = CV_TEMPLATE_OPTIONS.find((item) => item.id === templateId) || CV_TEMPLATE_OPTIONS[1];
    return `
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Source+Sans+3:wght@400;600;700&family=DM+Sans:wght@400;500;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap');
        .cv-doc {
            --accent: ${template.accent};
            --heading-font: '${template.headingFont}', sans-serif;
            --body-font: '${template.bodyFont}', sans-serif;
            color: #1f2933;
            background: #fff;
            font-family: var(--body-font);
            font-size: 13.5px;
            line-height: 1.55;
            max-width: 860px;
            margin: 0 auto;
            padding: 48px;
        }
        .cv-doc * { box-sizing: border-box; }
        .cv-name { font-family: var(--heading-font); font-size: 34px; line-height: 1.1; margin: 0 0 10px; color: var(--accent); }
        .cv-contact { color: #52606d; font-size: 13px; margin-bottom: 24px; }
        .cv-contact span + span::before { content: ' • '; }
        .cv-section { margin-top: 26px; page-break-inside: avoid; }
        .cv-section h2 { font-family: var(--heading-font); font-size: 15px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); margin: 0 0 12px; padding-bottom: 8px; border-bottom: 2px solid rgba(0,0,0,0.08); }
        .cv-item { margin-bottom: 16px; page-break-inside: avoid; }
        /* Two-row item header. Each row is a left/right flex pair where the
           date (right) never shrinks or wraps below — matches the Jack Ryan
           layout the user asked us to mirror across every template. */
        .cv-item-header { display: flex; flex-direction: column; gap: 2px; }
        .cv-item-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
        .cv-item-row > *:first-child { min-width: 0; }
        .cv-item-title { font-weight: 700; font-size: 14px; }
        .cv-item-subtitle { color: #4a5568; font-style: italic; font-weight: 500; font-size: 13px; margin-top: 1px; }
        .cv-item-date { color: #52606d; font-size: 12.5px; white-space: nowrap; flex-shrink: 0; text-align: right; }
        .cv-item-row.secondary .cv-item-date { font-style: italic; }
        .cv-item-tech { font-style: italic; font-weight: 400; color: #4a5568; }
        .cv-bullets { margin: 8px 0 0 18px; padding: 0; }
        .cv-bullets li { margin-bottom: 6px; }
        .cv-plain-list { margin: 0; padding-left: 18px; }
        .cv-plain-list li { margin-bottom: 6px; }
        .cv-skill-list { display: flex; flex-wrap: wrap; gap: 8px; }
        .cv-skill-chip { border: 1px solid rgba(0,0,0,0.14); border-left: 3px solid var(--accent); padding: 6px 10px; border-radius: 8px; }
        /* Categorized skills — bold label + colon + comma-separated items per row */
        .cv-skill-groups { display: flex; flex-direction: column; gap: 6px; }
        .cv-skill-row { font-size: 13px; line-height: 1.55; }
        .cv-skill-row strong { color: var(--accent); margin-right: 4px; }
        /* ===== Executive — formal, centered, serif, law-firm aesthetic ===== */
        .template-executive { padding: 64px 64px 56px; }
        .template-executive .cv-header {
            text-align: center;
            border-bottom: none;
            padding-bottom: 0;
            margin-bottom: 28px;
        }
        .template-executive .cv-name {
            font-size: 36px;
            text-transform: uppercase;
            letter-spacing: 0.18em;
            margin: 0 0 10px;
        }
        .template-executive .cv-contact { text-align: center; color: #4a5568; }
        .template-executive .cv-contact span + span::before { content: '   \\B7   '; color: var(--accent); }
        .template-executive .cv-header::after {
            content: '';
            display: block;
            height: 5px;
            border-top: 1px solid var(--accent);
            border-bottom: 1px solid var(--accent);
            margin-top: 22px;
        }
        .template-executive .cv-section h2 {
            border-bottom: none;
            border-top: 1px solid rgba(0,0,0,0.14);
            padding: 14px 0 0;
            margin-top: 8px;
            font-size: 12.5px;
            letter-spacing: 0.22em;
            text-align: center;
            font-weight: 600;
        }
        .template-executive .cv-item-date { font-style: italic; color: #6b7280; }
        .template-executive .cv-skill-list { display: block; line-height: 1.7; }
        .template-executive .cv-skill-chip {
            border: none; padding: 0; border-radius: 0; background: transparent;
        }
        .template-executive .cv-skill-chip + .cv-skill-chip::before {
            content: '  \\B7  '; color: var(--accent);
        }

        /* ===== Modern — bold colored masthead, tech / startup aesthetic ===== */
        .template-modern { padding: 0; max-width: 880px; }
        .template-modern .cv-header {
            background: var(--accent);
            color: #fff;
            padding: 40px 48px 28px;
            margin: 0;
            border: none;
        }
        .template-modern .cv-name {
            color: #fff;
            font-size: 36px;
            font-weight: 700;
            margin-bottom: 8px;
        }
        .template-modern .cv-contact { color: rgba(255,255,255,0.92); margin-bottom: 0; }
        .template-modern .cv-contact span + span::before { content: '   \\2022   '; color: rgba(255,255,255,0.6); }
        .template-modern .cv-section { padding: 0 48px; margin-top: 26px; }
        .template-modern .cv-section:last-child { padding-bottom: 48px; }
        .template-modern .cv-section h2 {
            border-bottom: none;
            padding-bottom: 4px;
            font-weight: 700;
            position: relative;
        }
        .template-modern .cv-section h2::after {
            content: '';
            display: block;
            width: 36px; height: 3px;
            background: var(--accent);
            margin-top: 6px;
            border-radius: 2px;
        }
        .template-modern .cv-item {
            padding-left: 16px;
            border-left: 3px solid var(--accent);
            background: rgba(45,106,95,0.04);
            padding-top: 6px;
            padding-bottom: 6px;
            padding-right: 12px;
            border-radius: 0 4px 4px 0;
        }
        .template-modern .cv-skill-list { gap: 6px; }
        .template-modern .cv-skill-chip {
            background: var(--accent);
            color: #fff;
            border: none;
            border-radius: 999px;
            padding: 4px 12px;
            font-weight: 500;
            font-size: 12.5px;
        }

        /* ===== Compact — dense single-page academic CV aesthetic ===== */
        .template-compact {
            padding: 32px 40px;
            font-size: 12px;
            line-height: 1.45;
            max-width: 820px;
            background: #ffffff;
        }
        .template-compact .cv-header {
            text-align: center;
            padding-bottom: 12px;
            margin-bottom: 16px;
            border-bottom: 1.5px solid var(--accent);
        }
        .template-compact .cv-header .cv-name { font-size: 24px; margin: 0 0 4px; letter-spacing: 0; }
        .template-compact .cv-contact { font-size: 11.5px; margin-bottom: 0; justify-content: center; }
        /* Each section gets its own bordered, rounded box. The h2 sits inside
           the box at the top with a thin rule under it, separating heading
           from content cleanly. */
        .template-compact .cv-section {
            margin-top: 0;
            margin-bottom: 12px;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 12px 16px 14px;
            background: #ffffff;
            box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
            page-break-inside: avoid;
        }
        .template-compact .cv-section h2 {
            font-size: 11px;
            padding-bottom: 5px;
            margin: 0 0 10px;
            border-bottom: 1px solid rgba(0,0,0,0.12);
            letter-spacing: 0.14em;
            color: var(--accent);
        }
        .template-compact .cv-item { margin-bottom: 10px; }
        .template-compact .cv-item:last-child { margin-bottom: 0; }
        /* Compact reuses the shared two-row .cv-item-row layout — company bold
           top-left + date top-right, role italic on the next line. We only tighten
           the type sizes here so the section stays dense. */
        .template-compact .cv-item-title { font-size: 12px; font-weight: 700; }
        .template-compact .cv-item-subtitle { font-size: 11.5px; }
        .template-compact .cv-item-date { font-size: 11.5px; font-style: italic; color: #6b7280; }
        .template-compact .cv-bullets { margin: 4px 0 0 16px; }
        .template-compact .cv-bullets li { font-size: 11.5px; margin-bottom: 2px; }
        .template-compact .cv-plain-list li { font-size: 11.5px; margin-bottom: 2px; }
        .template-compact .cv-skill-row { font-size: 11.5px; line-height: 1.5; }
        .template-compact .cv-skill-list { display: block; }
        .template-compact .cv-skill-chip {
            display: inline;
            border: none;
            padding: 0;
            border-radius: 0;
            background: transparent;
            font-size: 11.5px;
        }
        .template-compact .cv-skill-chip + .cv-skill-chip::before {
            content: ' \\2022 ';
            color: #94a3b8;
            margin: 0 4px;
        }
        /* ===== Sentinel — two-column corporate-professional ===== */
        .template-sentinel {
            --jr-primary: #0A1628;
            --jr-accent: #C9A84C;
            --jr-muted: #6b7280;
            --jr-rule: #d8dadf;
            padding: 0;
            max-width: 880px;
            color: #1a202c;
            font-family: 'Inter', system-ui, -apple-system, sans-serif;
            font-size: 11px;
            line-height: 1.55;
            overflow-wrap: anywhere;
            word-break: break-word;
        }
        .template-sentinel * { min-width: 0; }
        .template-sentinel .jr-header {
            background: var(--jr-primary);
            color: #fff;
            padding: 28px 40px 24px;
            border-bottom: 3px solid var(--jr-accent);
        }
        .template-sentinel .jr-name {
            margin: 0;
            font-size: 30px;
            font-weight: 800;
            letter-spacing: 3px;
            text-transform: uppercase;
            line-height: 1.1;
        }
        .template-sentinel .jr-title {
            margin: 6px 0 0;
            font-size: 12px;
            font-weight: 500;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: var(--jr-accent);
        }
        .template-sentinel .jr-body {
            display: grid;
            grid-template-columns: 30% 70%;
            gap: 0;
        }
        .template-sentinel .jr-sidebar {
            background: #f6f7f9;
            padding: 28px 24px 36px;
            border-right: 1px solid var(--jr-rule);
        }
        .template-sentinel .jr-main {
            padding: 28px 32px 36px;
        }
        .template-sentinel .jr-section { margin-bottom: 20px; page-break-inside: avoid; }
        .template-sentinel .jr-section h2 {
            margin: 0 0 10px;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: var(--jr-primary);
            padding-bottom: 6px;
            border-bottom: 1px solid var(--jr-rule);
            position: relative;
        }
        .template-sentinel .jr-section h2::after {
            content: '';
            position: absolute;
            left: 0; bottom: -1px;
            width: 28px; height: 2px;
            background: var(--jr-accent);
        }
        .template-sentinel .jr-contact-list { list-style: none; padding: 0; margin: 0; }
        .template-sentinel .jr-contact-list li { font-size: 10.5px; margin-bottom: 5px; word-break: break-word; color: #1a202c; }
        .template-sentinel .jr-skill-group { margin-bottom: 10px; }
        .template-sentinel .jr-skill-group .jr-skill-label { font-size: 9.5px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: var(--jr-primary); margin-bottom: 4px; }
        .template-sentinel .jr-skill-group ul { list-style: none; padding: 0; margin: 0; font-size: 10.5px; color: #2d3748; }
        .template-sentinel .jr-skill-group ul li { margin-bottom: 3px; }
        .template-sentinel .jr-edu-item { font-size: 10.5px; margin-bottom: 8px; }
        .template-sentinel .jr-summary { font-size: 11px; line-height: 1.65; color: #2d3748; margin: 0 0 4px; }
        .template-sentinel .jr-experience-item { margin-bottom: 16px; page-break-inside: avoid; }
        .template-sentinel .jr-exp-head {
            display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 2px;
        }
        .template-sentinel .jr-exp-role { font-size: 12.5px; font-weight: 700; color: var(--jr-primary); }
        .template-sentinel .jr-exp-dates { font-size: 10px; color: var(--jr-muted); font-style: italic; white-space: nowrap; }
        .template-sentinel .jr-exp-company { font-size: 11px; font-weight: 600; color: #374151; margin-bottom: 4px; }
        .template-sentinel .jr-bullets {
            margin: 6px 0 0 0;
            padding-left: 18px;
            list-style-type: disc;
            list-style-position: outside;
        }
        .template-sentinel .jr-bullets li {
            font-size: 10.5px;
            margin-bottom: 3px;
            color: #2d3748;
            padding-left: 2px;
        }
        .template-sentinel .jr-bullets li::marker { color: var(--jr-accent); }
        .template-sentinel .jr-project { margin-bottom: 10px; page-break-inside: avoid; }
        .template-sentinel .jr-project-title { font-size: 11.5px; font-weight: 700; color: var(--jr-primary); }
        .template-sentinel .jr-project-desc { font-size: 10.5px; color: #2d3748; margin-top: 2px; }
        .template-sentinel .jr-project-tech { font-size: 10px; color: var(--jr-muted); margin-top: 2px; font-style: italic; }
        .template-sentinel .jr-project-tech-inline { font-weight: 400; font-style: italic; color: var(--jr-muted); font-size: 11px; }
        @media print {
            @page { margin: 0; size: A4; }
            body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .cv-doc { max-width: none; min-height: 100vh; }
            .template-sentinel .jr-experience-item,
            .template-sentinel .jr-section,
            .template-sentinel .jr-project { page-break-inside: avoid; }
        }
    `;
}

function buildSentinelMarkup(viewModel) {
    const jobTitle = cleanSentence(viewModel.jobTitle);
    const contactItems = (viewModel.contact || []).filter(Boolean);
    const skillGroups = viewModel.skillGroups && viewModel.skillGroups.length
        ? viewModel.skillGroups
        : (viewModel.skills && viewModel.skills.length ? [{ label: 'Skills', items: viewModel.skills }] : []);

    const sidebar = `
        <aside class="jr-sidebar">
            ${contactItems.length ? `
                <section class="jr-section" aria-label="Contact">
                    <h2>Contact</h2>
                    <ul class="jr-contact-list">
                        ${contactItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                    </ul>
                </section>` : ''}
            ${skillGroups.length ? `
                <section class="jr-section">
                    <h2>Skills</h2>
                    ${skillGroups.map((group) => `
                        <div class="jr-skill-group">
                            ${group.label ? `<div class="jr-skill-label">${escapeHtml(group.label)}</div>` : ''}
                            <ul>${(group.items || []).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
                        </div>
                    `).join('')}
                </section>` : ''}
            ${viewModel.education && viewModel.education.length ? `
                <section class="jr-section">
                    <h2>Education</h2>
                    ${viewModel.education.map((e) => `<div class="jr-edu-item">${escapeHtml(e)}</div>`).join('')}
                </section>` : ''}
            ${viewModel.certifications && viewModel.certifications.length ? `
                <section class="jr-section">
                    <h2>Certifications</h2>
                    ${viewModel.certifications.map((c) => `<div class="jr-edu-item">${escapeHtml(c)}</div>`).join('')}
                </section>` : ''}
            ${viewModel.languages && viewModel.languages.length ? `
                <section class="jr-section">
                    <h2>Languages</h2>
                    ${viewModel.languages.map((l) => `<div class="jr-edu-item">${escapeHtml(l)}</div>`).join('')}
                </section>` : ''}
        </aside>
    `;

    const main = `
        <main class="jr-main">
            ${viewModel.summary ? `
                <section class="jr-section">
                    <h2>Professional Summary</h2>
                    <p class="jr-summary">${escapeHtml(viewModel.summary)}</p>
                </section>` : ''}
            ${viewModel.experiences && viewModel.experiences.length ? `
                <section class="jr-section">
                    <h2>Experience</h2>
                    ${viewModel.experiences.map((exp) => {
                        const primaryLeft = escapeHtml(exp.company || exp.title || 'Experience');
                        const showRole = exp.title && exp.company && exp.title !== exp.company;
                        const showSecondary = showRole || exp.location;
                        return `
                        <article class="jr-experience-item">
                            <div class="jr-exp-head">
                                <div class="jr-exp-role">${primaryLeft}</div>
                                ${exp.duration ? `<div class="jr-exp-dates">${escapeHtml(exp.duration)}</div>` : ''}
                            </div>
                            ${showSecondary ? `<div class="jr-exp-head" style="margin-top: 2px;">
                                <div class="jr-exp-company">${showRole ? escapeHtml(exp.title) : ''}</div>
                                ${exp.location ? `<div class="jr-exp-dates">${escapeHtml(exp.location)}</div>` : ''}
                            </div>` : ''}
                            ${(exp.details && exp.details.length) ? `<ul class="jr-bullets">${exp.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>` : ''}
                        </article>
                        `;
                    }).join('')}
                </section>` : ''}
            ${viewModel.projects && viewModel.projects.length ? `
                <section class="jr-section">
                    <h2>Projects</h2>
                    ${viewModel.projects.map((p) => `
                        <article class="jr-project">
                            <div class="jr-exp-head">
                                <div class="jr-project-title">${escapeHtml(p.name || 'Project')}${p.techStack ? ` <span class="jr-project-tech-inline"> | ${escapeHtml(p.techStack)}</span>` : ''}</div>
                                ${p.year ? `<div class="jr-exp-dates">${escapeHtml(p.year)}</div>` : ''}
                            </div>
                            ${(p.details && p.details.length) ? `<ul class="jr-bullets">${p.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>` : ''}
                        </article>
                    `).join('')}
                </section>` : ''}
        </main>
    `;

    return `
        <div class="cv-doc template-sentinel">
            <header class="jr-header">
                <h1 class="jr-name">${escapeHtml(viewModel.name || 'Candidate')}</h1>
                ${jobTitle ? `<p class="jr-title">${escapeHtml(jobTitle)}</p>` : ''}
            </header>
            <div class="jr-body">
                ${sidebar}
                ${main}
            </div>
        </div>
    `;
}

function buildLatexPlaceholderMarkup(viewModel, templateId) {
    const template = CV_TEMPLATE_OPTIONS.find((t) => t.id === templateId) || {};
    const name = escapeHtml(viewModel.name || 'Candidate');
    return `
        <div class="cv-doc" style="padding:64px 32px;text-align:center;font-family:'Inter',system-ui,sans-serif;color:#1a202c;background:#fff;max-width:880px;margin:0 auto;">
            <div style="font-size:48px;margin-bottom:12px;">&#x1F4DC;</div>
            <h2 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#0A1628;letter-spacing:0.5px;">${escapeHtml(template.name || templateId)}</h2>
            <p style="margin:0 0 24px;color:#64748b;max-width:520px;margin-left:auto;margin-right:auto;line-height:1.55;font-size:13.5px;">
                ${escapeHtml(template.description || '')}
            </p>
            <div style="display:inline-block;padding:12px 20px;background:#f6f7f9;border:1px solid #d8dadf;border-radius:6px;font-size:12.5px;color:#475569;">
                LaTeX templates are compiled server-side. Click <strong>Download PDF</strong> to generate <strong>${name}</strong>&rsquo;s document.
            </div>
        </div>
    `;
}

export function buildCvMarkup(viewModel, templateId = 'modern') {
    const tmpl = CV_TEMPLATE_OPTIONS.find((t) => t.id === templateId);
    if (tmpl?.renderType === 'latex') {
        return buildLatexPlaceholderMarkup(viewModel, templateId);
    }
    if (templateId === 'sentinel') {
        return buildSentinelMarkup(viewModel);
    }
    const contactHtml = viewModel.contact.map((item) => `<span>${escapeHtml(item)}</span>`).join('');
    // Each experience renders as a Jack Ryan-style two-row header:
    //   Row 1: Company (bold)         Duration   (right-aligned)
    //   Row 2: Role    (italic)       Location   (right italic)
    // .cv-item-row is a flexbox with the date/location locked to the right.
    const experienceHtml = viewModel.experiences.map((item) => {
        const primaryLeft = escapeHtml(item.company || item.title || 'Experience');
        const showRole = item.title && item.company && item.title !== item.company;
        const showSecondary = showRole || item.location;
        return `
        <div class="cv-item">
            <div class="cv-item-header">
                <div class="cv-item-row primary">
                    <div class="cv-item-title">${primaryLeft}</div>
                    ${item.duration ? `<div class="cv-item-date">${escapeHtml(item.duration)}</div>` : ''}
                </div>
                ${showSecondary ? `<div class="cv-item-row secondary">
                    <div class="cv-item-subtitle">${showRole ? escapeHtml(item.title) : ''}</div>
                    ${item.location ? `<div class="cv-item-date">${escapeHtml(item.location)}</div>` : ''}
                </div>` : ''}
            </div>
            ${item.details.length ? `<ul class="cv-bullets">${item.details.map((detail) => `<li>${escapeHtml(detail)}</li>`).join('')}</ul>` : ''}
        </div>
        `;
    }).join('');
    // Project header: name in bold + " | " + tech stack in italic on the left,
    // year on the right — same Jack Ryan layout the user asked for everywhere.
    const projectHtml = viewModel.projects.map((item) => `
        <div class="cv-item">
            <div class="cv-item-header">
                <div class="cv-item-row primary">
                    <div class="cv-item-title">
                        ${escapeHtml(item.name || 'Project')}${item.techStack ? ` <span class="cv-item-tech"> | ${escapeHtml(item.techStack)}</span>` : ''}
                    </div>
                    ${item.year ? `<div class="cv-item-date">${escapeHtml(item.year)}</div>` : ''}
                </div>
            </div>
            ${item.details.length ? `<ul class="cv-bullets">${item.details.map((detail) => `<li>${escapeHtml(detail)}</li>`).join('')}</ul>` : ''}
        </div>
    `).join('');

    return `
        <div class="cv-doc template-${templateId}">
            <div class="cv-header">
                <h1 class="cv-name">${escapeHtml(viewModel.name || 'Candidate')}</h1>
                <div class="cv-contact">${contactHtml}</div>
            </div>
            ${viewModel.summary ? `<section class="cv-section"><h2>Summary</h2><div>${escapeHtml(viewModel.summary)}</div></section>` : ''}
            ${viewModel.experiences.length ? `<section class="cv-section"><h2>Experience</h2>${experienceHtml}</section>` : ''}
            ${viewModel.education.length ? `<section class="cv-section"><h2>Education</h2><ul class="cv-plain-list">${viewModel.education.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></section>` : ''}
            ${viewModel.skillGroups.length ? `<section class="cv-section"><h2>Skills</h2><div class="cv-skill-groups">${viewModel.skillGroups.map((g) => `<div class="cv-skill-row"><strong>${escapeHtml(g.label)}:</strong> ${escapeHtml(g.items.join(', '))}</div>`).join('')}</div></section>` : ''}
            ${viewModel.certifications.length ? `<section class="cv-section"><h2>Certifications</h2><ul class="cv-plain-list">${viewModel.certifications.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></section>` : ''}
            ${projectHtml ? `<section class="cv-section"><h2>Projects</h2>${projectHtml}</section>` : ''}
        </div>
    `;
}

function xmlEscape(value = '') {
    return escapeHtml(value).replace(/&#39;/g, '&apos;');
}

function paragraphXml(text, style = 'BodyText') {
    return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

function getPdfFontFamily(templateId = 'modern') {
    if (templateId === 'executive') return 'times';
    return 'helvetica';
}

function writeWrappedText(doc, text, x, y, maxWidth, options = {}) {
    const lines = doc.splitTextToSize(String(text || ''), maxWidth);
    if (!lines.length) return y;
    doc.text(lines, x, y, options);
    return y + (lines.length * (options.lineHeight || 6));
}

function writeSectionHeading(doc, label, y, accent) {
    doc.setFont(undefined, 'bold');
    doc.setFontSize(12);
    doc.setTextColor(accent);
    doc.text(label.toUpperCase(), 18, y);
    doc.setDrawColor(accent);
    doc.setLineWidth(0.4);
    doc.line(18, y + 2, 192, y + 2);
    doc.setTextColor('#1f2933');
    return y + 8;
}

function ensurePdfPage(doc, y, neededHeight = 12) {
    if (y + neededHeight <= 280) return y;
    doc.addPage();
    return 18;
}

async function generateSentinelPdfBlob(viewModel) {
    // Two-column A4 (210mm x 297mm), navy header + gold rule. helvetica is the closest
    // built-in jsPDF font to Inter; web preview uses Inter via @font-face.
    const PAGE_W = 210, PAGE_H = 297;
    const HEADER_H = 32;
    const SIDEBAR_W = 63; // 30% of body
    const SIDEBAR_PAD = 6;
    const MAIN_X = SIDEBAR_W + 6;
    const MAIN_W = PAGE_W - MAIN_X - 8;
    const PRIMARY = '#0A1628';
    const ACCENT = '#C9A84C';
    const RULE = '#d8dadf';

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    // --- Header ---
    doc.setFillColor(PRIMARY);
    doc.rect(0, 0, PAGE_W, HEADER_H, 'F');
    doc.setFillColor(ACCENT);
    doc.rect(0, HEADER_H, PAGE_W, 1, 'F');
    doc.setTextColor('#FFFFFF');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text((viewModel.name || 'Candidate').toUpperCase(), 12, 17, { charSpace: 0.8 });
    if (viewModel.jobTitle) {
        doc.setTextColor(ACCENT);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(String(viewModel.jobTitle).toUpperCase(), 12, 25, { charSpace: 0.6 });
    }

    // --- Sidebar background ---
    doc.setFillColor('#f6f7f9');
    doc.rect(0, HEADER_H + 1, SIDEBAR_W, PAGE_H - HEADER_H - 1, 'F');

    // Shared section header (column-scoped wrap)
    const drawSectionHeader = (label, x, y, width) => {
        doc.setTextColor(PRIMARY);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text(label.toUpperCase(), x, y, { charSpace: 0.6 });
        doc.setDrawColor(RULE);
        doc.setLineWidth(0.2);
        doc.line(x, y + 1.5, x + width, y + 1.5);
        doc.setDrawColor(ACCENT);
        doc.setLineWidth(0.6);
        doc.line(x, y + 1.5, x + 10, y + 1.5);
        return y + 5;
    };

    // ===== Sidebar content =====
    let sy = HEADER_H + 10;
    const sidebarWritable = SIDEBAR_W - SIDEBAR_PAD * 2;

    const sidebarSection = (label, lines, opts = {}) => {
        if (!lines.length) return;
        // page-break guard
        if (sy > PAGE_H - 25) { doc.addPage(); sy = 18; }
        sy = drawSectionHeader(label, SIDEBAR_PAD, sy, sidebarWritable);
        doc.setTextColor('#1a202c');
        doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
        doc.setFontSize(9);
        for (const line of lines) {
            const wrapped = doc.splitTextToSize(String(line), sidebarWritable);
            for (const w of wrapped) {
                if (sy > PAGE_H - 12) { doc.addPage(); sy = 18; }
                doc.text(w, SIDEBAR_PAD, sy);
                sy += 4;
            }
            sy += 0.8;
        }
        sy += 3;
    };

    sidebarSection('Contact', viewModel.contact || []);

    const skillGroups = viewModel.skillGroups && viewModel.skillGroups.length
        ? viewModel.skillGroups
        : (viewModel.skills && viewModel.skills.length ? [{ label: '', items: viewModel.skills }] : []);
    if (skillGroups.length) {
        if (sy > PAGE_H - 25) { doc.addPage(); sy = 18; }
        sy = drawSectionHeader('Skills', SIDEBAR_PAD, sy, sidebarWritable);
        for (const group of skillGroups) {
            if (group.label) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8);
                doc.setTextColor(PRIMARY);
                doc.text(String(group.label).toUpperCase(), SIDEBAR_PAD, sy);
                sy += 3.2;
            }
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor('#2d3748');
            for (const item of group.items || []) {
                const wrapped = doc.splitTextToSize(String(item), sidebarWritable);
                for (const w of wrapped) {
                    if (sy > PAGE_H - 12) { doc.addPage(); sy = 18; }
                    doc.text(w, SIDEBAR_PAD, sy);
                    sy += 3.6;
                }
            }
            sy += 2;
        }
        sy += 2;
    }

    sidebarSection('Education', viewModel.education || []);
    sidebarSection('Certifications', viewModel.certifications || []);
    sidebarSection('Languages', viewModel.languages || []);

    // ===== Main column =====
    let my = HEADER_H + 10;
    const mainEnsure = (needed) => {
        if (my + needed > PAGE_H - 12) { doc.addPage(); my = 18; }
    };

    if (viewModel.summary) {
        mainEnsure(20);
        my = drawSectionHeader('Professional Summary', MAIN_X, my, MAIN_W);
        doc.setTextColor('#2d3748');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(viewModel.summary, MAIN_W);
        for (const line of lines) {
            mainEnsure(5);
            doc.text(line, MAIN_X, my);
            my += 4.6;
        }
        my += 4;
    }

    if (viewModel.experiences && viewModel.experiences.length) {
        mainEnsure(16);
        my = drawSectionHeader('Experience', MAIN_X, my, MAIN_W);
        for (const exp of viewModel.experiences) {
            mainEnsure(14);
            // Jack Ryan-style two-row header:
            //   Row 1: Company (bold)            Duration (right, italic gray)
            //   Row 2: Role (italic gray)
            const primaryLeft = exp.company || exp.title || 'Experience';
            const showRole = exp.title && exp.company && exp.title !== exp.company;
            doc.setTextColor(PRIMARY);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10.5);
            doc.text(primaryLeft, MAIN_X, my);
            if (exp.duration) {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(8.5);
                doc.setTextColor('#6b7280');
                doc.text(String(exp.duration), MAIN_X + MAIN_W, my, { align: 'right' });
            }
            my += 4.5;
            if (showRole || exp.location) {
                doc.setTextColor('#374151');
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(9.5);
                if (showRole) doc.text(exp.title, MAIN_X, my);
                if (exp.location) {
                    doc.setFont('helvetica', 'italic');
                    doc.setFontSize(8.5);
                    doc.setTextColor('#6b7280');
                    doc.text(String(exp.location), MAIN_X + MAIN_W, my, { align: 'right' });
                }
                my += 4;
            }
            doc.setTextColor('#2d3748');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9.5);
            for (const detail of exp.details || []) {
                const wrapped = doc.splitTextToSize(`• ${detail}`, MAIN_W - 2);
                for (const w of wrapped) {
                    mainEnsure(5);
                    doc.text(w, MAIN_X + 2, my);
                    my += 4;
                }
            }
            my += 3.5;
        }
    }

    if (viewModel.projects && viewModel.projects.length) {
        mainEnsure(16);
        my = drawSectionHeader('Projects', MAIN_X, my, MAIN_W);
        for (const project of viewModel.projects) {
            mainEnsure(10);
            // Project header: name bold + " | " + tech italic on the same line,
            // year (if any) right-aligned. Mirrors the Jack Ryan layout.
            doc.setTextColor(PRIMARY);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            const projectName = project.name || 'Project';
            doc.text(projectName, MAIN_X, my);
            let cursor = MAIN_X + doc.getTextWidth(projectName);
            if (project.techStack) {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(9);
                doc.setTextColor('#6b7280');
                doc.text(`  |  ${String(project.techStack)}`, cursor, my);
            }
            if (project.year) {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(8.5);
                doc.setTextColor('#6b7280');
                doc.text(String(project.year), MAIN_X + MAIN_W, my, { align: 'right' });
            }
            my += 4.5;
            doc.setTextColor('#2d3748');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9.5);
            for (const detail of project.details || []) {
                const wrapped = doc.splitTextToSize(`• ${detail}`, MAIN_W - 2);
                for (const w of wrapped) {
                    mainEnsure(5);
                    doc.text(w, MAIN_X + 2, my);
                    my += 4;
                }
            }
            my += 2.5;
        }
    }

    return doc.output('blob');
}

// Per-template PDF header. Returns the new y cursor.
function drawPdfHeader(doc, viewModel, templateId, accent, fontFamily) {
    if (templateId === 'executive') {
        // Centered, uppercase, tracked-out serif name with double horizontal rule below.
        doc.setFont(fontFamily, 'bold');
        doc.setFontSize(22);
        doc.setTextColor(accent);
        doc.text((viewModel.name || 'Candidate').toUpperCase(), 105, 24, { align: 'center', charSpace: 1.5 });
        if (viewModel.contact.length) {
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(10);
            doc.setTextColor('#4a5568');
            doc.text(viewModel.contact.join('   ·   '), 105, 32, { align: 'center' });
        }
        doc.setDrawColor(accent);
        doc.setLineWidth(0.25);
        doc.line(28, 38, 182, 38);
        doc.line(28, 40, 182, 40);
        doc.setTextColor('#1f2933');
        return 48;
    }
    if (templateId === 'modern') {
        // Full-width filled accent band across the top, white name inside.
        doc.setFillColor(accent);
        doc.rect(0, 0, 210, 38, 'F');
        doc.setFont(fontFamily, 'bold');
        doc.setFontSize(24);
        doc.setTextColor('#FFFFFF');
        doc.text(viewModel.name || 'Candidate', 16, 20);
        if (viewModel.contact.length) {
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(9.5);
            doc.setTextColor('#FFFFFF');
            doc.text(viewModel.contact.join('   •   '), 16, 30);
        }
        doc.setTextColor('#1f2933');
        return 46;
    }
    // Compact (default) — centered name with a thin accent rule below contact.
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(20);
    doc.setTextColor(accent);
    doc.text(viewModel.name || 'Candidate', 105, 22, { align: 'center' });
    if (viewModel.contact.length) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9);
        doc.setTextColor('#52606d');
        doc.text(viewModel.contact.join('  ·  '), 105, 29, { align: 'center' });
    }
    doc.setDrawColor(accent);
    doc.setLineWidth(0.6);
    doc.line(16, 33, 194, 33);
    doc.setTextColor('#1f2933');
    return 40;
}

// Per-template PDF section heading. Returns the new y cursor.
function drawPdfSectionHeading(doc, label, y, accent, templateId) {
    if (templateId === 'executive') {
        // Top border, centered small-caps.
        doc.setDrawColor('#000000');
        doc.setLineWidth(0.2);
        doc.line(28, y, 182, y);
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(accent);
        doc.text(label.toUpperCase(), 105, y + 5, { align: 'center', charSpace: 1.2 });
        doc.setTextColor('#1f2933');
        return y + 10;
    }
    if (templateId === 'modern') {
        // Bold accent label with short underline accent.
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(accent);
        doc.text(label.toUpperCase(), 16, y, { charSpace: 0.4 });
        doc.setDrawColor(accent);
        doc.setLineWidth(0.9);
        doc.line(16, y + 1.5, 28, y + 1.5);
        doc.setTextColor('#1f2933');
        return y + 7;
    }
    // Compact — small label with full-width thin rule.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(accent);
    doc.text(label.toUpperCase(), 16, y, { charSpace: 0.5 });
    doc.setDrawColor('#cccccc');
    doc.setLineWidth(0.15);
    doc.line(16, y + 1.5, 194, y + 1.5);
    doc.setTextColor('#1f2933');
    return y + 5.5;
}

export async function generateCvPdfBlob(viewModel, templateId = 'modern') {
    if (templateId === 'sentinel') {
        return generateSentinelPdfBlob(viewModel);
    }
    const template = CV_TEMPLATE_OPTIONS.find((item) => item.id === templateId) || CV_TEMPLATE_OPTIONS[1];
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const accent = template.accent || '#2D6A5F';
    const fontFamily = getPdfFontFamily(templateId);

    let y = drawPdfHeader(doc, viewModel, templateId, accent, fontFamily);

    // Per-template body sizing. Compact uses smaller fonts + tighter line heights
    // to fit more content per page; the others stay at the readable defaults.
    const isCompact = templateId === 'compact';
    const bodySize = isCompact ? 9.5 : 10.5;
    const bulletSize = isCompact ? 9.5 : 10.5;
    const titleSize = isCompact ? 10 : 11;
    const lineH = isCompact ? 4.2 : 5;
    const itemGap = isCompact ? 1 : 2;
    const headingFn = (label, yy) => drawPdfSectionHeading(doc, label, yy, accent, templateId);

    // Compact: wrap each section in a stroke-only rounded rectangle so the
    // PDF matches the live preview (where each section sits in a bordered box).
    // The `draw` callback gets `(headingY)` and returns the final y after
    // drawing the section's content; we then draw the rect around the whole
    // span and advance y past it. For non-compact templates it's a no-op
    // wrapper that just runs draw() with normal heading + spacing.
    const COMPACT_BOX_GAP = 3.5;
    const COMPACT_BOX_PAD_TOP = 5;
    const COMPACT_BOX_PAD_BOTTOM = 3;
    const renderSection = (label, draw) => {
        if (!isCompact) {
            y = ensurePdfPage(doc, y, 24);
            const headingY = headingFn(label, y);
            y = draw(headingY);
            y += 1;
            return;
        }
        // Compact: bordered box per section
        y = ensurePdfPage(doc, y, 28);
        const boxStartY = y + COMPACT_BOX_GAP;
        const headingY = headingFn(label, boxStartY + COMPACT_BOX_PAD_TOP);
        const contentEndY = draw(headingY);
        const boxEndY = contentEndY + COMPACT_BOX_PAD_BOTTOM;
        doc.setDrawColor('#cbd5e1');
        doc.setLineWidth(0.25);
        doc.roundedRect(14, boxStartY, 182, boxEndY - boxStartY, 1.6, 1.6, 'S');
        y = boxEndY;
    };

    if (viewModel.summary) {
        renderSection('Summary', (startY) => {
            let yy = startY;
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(isCompact ? 10 : 11);
            yy = writeWrappedText(doc, viewModel.summary, 18, yy, 174, { lineHeight: isCompact ? 4.6 : 5.5 }) + 1;
            return yy;
        });
    }

    if (viewModel.experiences.length) {
        renderSection('Experience', (startY) => {
            let yy = startY;
            for (const item of viewModel.experiences) {
                yy = ensurePdfPage(doc, yy, 18);
                if (isCompact) {
                    // Compact-dense version of the Jack Ryan two-row header:
                    //   Row 1: Company (bold) — Role (italic)        Duration (right italic)
                    //   Kept on a single line because Compact is the dense layout.
                    doc.setFont(fontFamily, 'bold');
                    doc.setFontSize(titleSize);
                    doc.setTextColor('#1f2933');
                    const primaryLeft = item.company || item.title || 'Experience';
                    doc.text(primaryLeft, 18, yy);
                    // Italic role appended after a thin em-dash if both fields are present
                    if (item.title && item.company && item.title !== item.company) {
                        const compW = doc.getTextWidth(primaryLeft);
                        doc.setFont(fontFamily, 'italic');
                        doc.setFontSize(bodySize);
                        doc.setTextColor('#4a5568');
                        doc.text(`  —  ${item.title}`, 18 + compW, yy);
                    }
                    if (item.duration) {
                        doc.setFont(fontFamily, 'italic');
                        doc.setFontSize(bodySize);
                        doc.setTextColor('#6b7280');
                        doc.text(item.duration, 192, yy, { align: 'right' });
                    }
                    doc.setTextColor('#1f2933');
                    yy += lineH + 0.5;
                } else {
                    // Jack Ryan-style two-row header:
                    //   Row 1: Company (bold)           Duration (right)
                    //   Row 2: Role (italic)
                    // Falls back gracefully when only one of title/company exists.
                    const primaryLeft = item.company || item.title || 'Experience';
                    doc.setFont(fontFamily, 'bold');
                    doc.setFontSize(titleSize);
                    doc.setTextColor('#1f2933');
                    yy = writeWrappedText(doc, primaryLeft, 18, yy, 120, { lineHeight: 5.5 });
                    if (item.duration) {
                        doc.setFont(fontFamily, 'normal');
                        doc.setFontSize(10);
                        doc.setTextColor('#52606d');
                        doc.text(item.duration, 192, yy - 5.5, { align: 'right' });
                        doc.setTextColor('#1f2933');
                    }
                    const hasSecondRole = item.title && item.company && item.title !== item.company;
                    if (hasSecondRole || item.location) {
                        doc.setFont(fontFamily, 'italic');
                        doc.setFontSize(bodySize);
                        doc.setTextColor('#4a5568');
                        if (hasSecondRole) {
                            doc.text(item.title, 18, yy);
                        }
                        if (item.location) {
                            doc.setTextColor('#6b7280');
                            doc.text(String(item.location), 192, yy, { align: 'right' });
                        }
                        yy += lineH + 1;
                        doc.setTextColor('#1f2933');
                    }
                }
                for (const detail of item.details || []) {
                    yy = ensurePdfPage(doc, yy, 9);
                    doc.setFont(fontFamily, 'normal');
                    doc.setFontSize(bulletSize);
                    yy = writeWrappedText(doc, `• ${detail}`, 22, yy, 168, { lineHeight: lineH }) + 0.5;
                }
                yy += itemGap;
            }
            return yy;
        });
    }

    if (viewModel.education.length) {
        renderSection('Education', (startY) => {
            let yy = startY;
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(bodySize);
            for (const item of viewModel.education) {
                yy = ensurePdfPage(doc, yy, 9);
                yy = writeWrappedText(doc, isCompact ? item : `• ${item}`, 18, yy, 174, { lineHeight: lineH }) + 0.5;
            }
            return yy;
        });
    }

    if (viewModel.skillGroups.length) {
        renderSection('Skills', (startY) => {
            let yy = startY;
            const labelSize = bodySize;
            const itemSize = bodySize;
            for (const group of viewModel.skillGroups) {
                // "Languages:" in bold accent, then items on the same line in normal text.
                // jsPDF doesn't support inline runs, so we measure the bold label width
                // and start the items right after it. Wraps onto subsequent lines with a
                // small hanging indent so wrapped items don't slide under the label.
                doc.setFont(fontFamily, 'bold');
                doc.setFontSize(labelSize);
                doc.setTextColor(accent);
                const labelText = `${group.label}:`;
                doc.text(labelText, 18, yy);
                const labelWidth = doc.getTextWidth(labelText) + 2;

                doc.setFont(fontFamily, 'normal');
                doc.setFontSize(itemSize);
                doc.setTextColor('#1f2933');
                const itemsText = group.items.join(', ');
                const firstLineMax = 174 - labelWidth;
                const lines = doc.splitTextToSize(itemsText, firstLineMax);
                if (lines.length) {
                    doc.text(lines[0], 18 + labelWidth, yy);
                }
                yy += lineH + 0.2;
                if (lines.length > 1) {
                    // Re-wrap remaining text against the full body width with a small
                    // hanging indent for the continuation lines.
                    const remaining = lines.slice(1).join(' ');
                    const indented = doc.splitTextToSize(remaining, 174 - 4);
                    for (const line of indented) {
                        yy = ensurePdfPage(doc, yy, 6);
                        doc.text(line, 18 + 4, yy);
                        yy += lineH + 0.2;
                    }
                }
                yy += 0.5;
            }
            doc.setTextColor('#1f2933');
            return yy;
        });
    }

    if (viewModel.certifications.length) {
        renderSection('Certifications', (startY) => {
            let yy = startY;
            doc.setFont(fontFamily, 'normal');
            doc.setFontSize(bodySize);
            for (const item of viewModel.certifications) {
                yy = ensurePdfPage(doc, yy, 9);
                yy = writeWrappedText(doc, isCompact ? item : `• ${item}`, 18, yy, 174, { lineHeight: lineH }) + 0.5;
            }
            return yy;
        });
    }

    if (viewModel.projects.length) {
        renderSection('Projects', (startY) => {
            let yy = startY;
            for (const item of viewModel.projects) {
                yy = ensurePdfPage(doc, yy, 14);
                // Bold project name, then "| <tech stack>" italic on the same line.
                // Year (if any) right-aligned. jsPDF doesn't do mixed runs natively,
                // so we measure widths and place each piece manually.
                doc.setFont(fontFamily, 'bold');
                doc.setFontSize(titleSize - 0.2);
                doc.setTextColor('#1f2933');
                const projectName = item.name || 'Project';
                doc.text(projectName, 18, yy);
                let cursorX = 18 + doc.getTextWidth(projectName);
                if (item.techStack) {
                    doc.setFont(fontFamily, 'italic');
                    doc.setFontSize(bodySize);
                    doc.setTextColor('#4a5568');
                    doc.text(`  |  ${item.techStack}`, cursorX, yy);
                }
                if (item.year) {
                    doc.setFont(fontFamily, 'italic');
                    doc.setFontSize(bodySize);
                    doc.setTextColor('#6b7280');
                    doc.text(item.year, 192, yy, { align: 'right' });
                }
                yy += lineH + 0.8;
                doc.setFont(fontFamily, 'normal');
                doc.setFontSize(bodySize);
                doc.setTextColor('#1f2933');
                for (const detail of item.details || []) {
                    yy = ensurePdfPage(doc, yy, 9);
                    yy = writeWrappedText(doc, `• ${detail}`, 22, yy, 168, { lineHeight: lineH }) + 0.5;
                }
                yy += itemGap;
            }
            return yy;
        });
    }

    return doc.output('blob');
}

// Build a paragraph that puts a left chunk and a right-aligned chunk on the
// same line (used for "Role / Date" pairs). Uses a single tab stop near the
// right margin. xmlEscape() is applied to the user-controlled strings.
function paragraphLeftRightXml(left, right, style = 'ItemTitle') {
    return `<w:p>` +
        `<w:pPr>` +
            `<w:pStyle w:val="${style}"/>` +
            `<w:tabs><w:tab w:val="right" w:pos="9000"/></w:tabs>` +
        `</w:pPr>` +
        `<w:r><w:t xml:space="preserve">${xmlEscape(left)}</w:t></w:r>` +
        `<w:r><w:tab/></w:r>` +
        `<w:r><w:rPr><w:b w:val="0"/><w:i/><w:color w:val="6b7280"/></w:rPr><w:t xml:space="preserve">${xmlEscape(right)}</w:t></w:r>` +
    `</w:p>`;
}

export async function generateCvDocxBlob(viewModel) {
    const zip = new JSZip();

    const experienceBlock = viewModel.experiences.flatMap((item) => {
        const left = [item.title, item.company].filter(Boolean).join(' — ');
        return [
            item.duration
                ? paragraphLeftRightXml(left || 'Experience', item.duration, 'ItemTitle')
                : paragraphXml(left || 'Experience', 'ItemTitle'),
            ...item.details.map((detail) => paragraphXml(detail, 'Bullet')),
        ];
    });

    const projectBlock = (viewModel.projects || []).flatMap((item) => [
        item.techStack
            ? paragraphLeftRightXml(item.name || 'Project', item.techStack, 'ItemTitle')
            : paragraphXml(item.name || 'Project', 'ItemTitle'),
        ...(item.details || []).map((detail) => paragraphXml(detail, 'Bullet')),
    ]);

    const skillsBlock = (() => {
        if (Array.isArray(viewModel.skillGroups) && viewModel.skillGroups.length) {
            return viewModel.skillGroups.map((g) => {
                const label = g.label ? `${g.label}: ` : '';
                return paragraphXml(`${label}${(g.items || []).join(', ')}`, 'BodyText');
            });
        }
        if (viewModel.skills && viewModel.skills.length) {
            return [paragraphXml(viewModel.skills.join(', '), 'BodyText')];
        }
        return [];
    })();

    const bodyParagraphs = [
        paragraphXml(viewModel.name || 'Candidate', 'Name'),
        ...(viewModel.jobTitle ? [paragraphXml(viewModel.jobTitle, 'JobTitle')] : []),
        ...(viewModel.contact.length ? [paragraphXml(viewModel.contact.join('  |  '), 'Contact')] : []),
        ...(viewModel.summary ? [paragraphXml('SUMMARY', 'SectionHeading'), paragraphXml(viewModel.summary, 'BodyText')] : []),
        ...(viewModel.experiences.length ? [paragraphXml('EXPERIENCE', 'SectionHeading'), ...experienceBlock] : []),
        ...(viewModel.education.length ? [paragraphXml('EDUCATION', 'SectionHeading'), ...viewModel.education.map((item) => paragraphXml(item, 'Bullet'))] : []),
        ...(projectBlock.length ? [paragraphXml('PROJECTS', 'SectionHeading'), ...projectBlock] : []),
        ...(skillsBlock.length ? [paragraphXml('SKILLS', 'SectionHeading'), ...skillsBlock] : []),
        ...(viewModel.certifications.length ? [paragraphXml('CERTIFICATIONS', 'SectionHeading'), ...viewModel.certifications.map((item) => paragraphXml(item, 'Bullet'))] : []),
        ...(viewModel.languages && viewModel.languages.length ? [paragraphXml('LANGUAGES', 'SectionHeading'), ...viewModel.languages.map((item) => paragraphXml(item, 'Bullet'))] : []),
    ].join('');

    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
</Types>`);
    zip.folder('_rels').file('.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
    const wordFolder = zip.folder('word');
    wordFolder.folder('_rels').file('document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
</Relationships>`);
    wordFolder.file('document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParagraphs}
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>
  </w:body>
</w:document>`);

    // Word style sheet. Twentieths-of-a-point for spacing; half-points for font size.
    //   220 = 11pt body | 280 = 14pt | 320 = 16pt | 480 = 24pt name
    //   spacing before/after in twips (1 pt = 20 twips, 1 line = 240 twips at single)
    wordFolder.file('styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="BodyText">
    <w:name w:val="Body Text"/>
    <w:pPr><w:spacing w:before="40" w:after="80"/></w:pPr>
    <w:rPr><w:sz w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Name">
    <w:name w:val="Name"/>
    <w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="40"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="1B2A4A"/><w:sz w:val="40"/><w:szCs w:val="40"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="JobTitle">
    <w:name w:val="Job Title"/>
    <w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="40"/></w:pPr>
    <w:rPr><w:i/><w:color w:val="475569"/><w:sz w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Contact">
    <w:name w:val="Contact"/>
    <w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="200"/></w:pPr>
    <w:rPr><w:color w:val="52606D"/><w:sz w:val="20"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="SectionHeading">
    <w:name w:val="Section Heading"/>
    <w:pPr>
      <w:spacing w:before="220" w:after="80"/>
      <w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="1B2A4A"/></w:pBdr>
    </w:pPr>
    <w:rPr><w:b/><w:caps/><w:color w:val="1B2A4A"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:spacing w:val="20"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="ItemTitle">
    <w:name w:val="Item Title"/>
    <w:pPr><w:spacing w:before="120" w:after="20"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Bullet">
    <w:name w:val="Bullet"/>
    <w:pPr>
      <w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>
      <w:spacing w:before="0" w:after="40"/>
      <w:ind w:left="360" w:hanging="220"/>
    </w:pPr>
    <w:rPr><w:sz w:val="22"/></w:rPr>
  </w:style>
</w:styles>`);

    // Real Word bullet list (Symbol font, indented). Referenced by the Bullet style.
    wordFolder.file('numbering.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="•"/>
      <w:lvlJc w:val="left"/>
      <w:pPr><w:ind w:left="360" w:hanging="220"/></w:pPr>
      <w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol" w:hint="default"/></w:rPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
</w:numbering>`);

    return zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
}
