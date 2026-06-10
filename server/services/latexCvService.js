import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { randomBytes } from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_ROOT = path.resolve(__dirname, '..', '..', 'templates');

// LaTeX special characters that need escaping when injected from user input.
// Each char maps to its safe LaTeX form. We do a single-pass substitution so
// the {} we insert for textbackslash/textasciitilde/textasciicircum don't get
// caught by the brace-escape rule that would normally apply to user-typed { }.
const LATEX_ESCAPES = {
    '\\': '\\textbackslash{}',
    '&':  '\\&',
    '%':  '\\%',
    '$':  '\\$',
    '#':  '\\#',
    '_':  '\\_',
    '{':  '\\{',
    '}':  '\\}',
    '~':  '\\textasciitilde{}',
    '^':  '\\textasciicircum{}',
};
const LATEX_ESCAPE_RE = /[\\&%$#_{}~^]/g;

export function escapeLatex(input) {
    if (input === null || input === undefined) return '';
    return String(input).replace(LATEX_ESCAPE_RE, (c) => LATEX_ESCAPES[c]);
}

function nonEmpty(v) {
    return typeof v === 'string' ? v.trim().length > 0 : Array.isArray(v) ? v.length > 0 : !!v;
}

function safeLabel(url) {
    if (!url) return '';
    try {
        const u = new URL(url);
        return u.host + (u.pathname && u.pathname !== '/' ? u.pathname : '');
    } catch {
        return String(url).replace(/^https?:\/\//i, '');
    }
}

function buildHeadingLine(personalInfo = {}) {
    const parts = [];
    if (nonEmpty(personalInfo.location)) parts.push(escapeLatex(personalInfo.location));
    if (nonEmpty(personalInfo.phone)) parts.push(escapeLatex(personalInfo.phone));
    if (nonEmpty(personalInfo.email)) {
        const email = escapeLatex(personalInfo.email);
        parts.push(`\\href{mailto:${email}}{\\underline{${email}}}`);
    }
    if (nonEmpty(personalInfo.linkedin)) {
        const url = String(personalInfo.linkedin);
        const label = escapeLatex(personalInfo.linkedinLabel || safeLabel(url));
        parts.push(`\\href{${escapeLatex(url)}}{\\underline{${label}}}`);
    }
    if (nonEmpty(personalInfo.github)) {
        const url = String(personalInfo.github);
        const label = escapeLatex(personalInfo.githubLabel || safeLabel(url));
        parts.push(`\\href{${escapeLatex(url)}}{\\underline{${label}}}`);
    }
    if (nonEmpty(personalInfo.portfolio)) {
        const url = String(personalInfo.portfolio);
        const label = escapeLatex(personalInfo.portfolioLabel || safeLabel(url));
        parts.push(`\\href{${escapeLatex(url)}}{\\underline{${label}}}`);
    }
    return parts.join(' $|$\n    ');
}

function buildBullets(bullets = []) {
    const items = bullets.filter(nonEmpty);
    if (!items.length) return '';
    const itemLines = items.map((b) => `      \\resumeItem{${escapeLatex(b)}}`).join('\n');
    return `\n    \\resumeItemListStart\n${itemLines}\n    \\resumeItemListEnd`;
}

function buildEducationSection(education = []) {
    const entries = (education || []).filter((e) => nonEmpty(e?.institution) || nonEmpty(e?.degree));
    if (!entries.length) return '';
    const items = entries.map((e) => {
        const inst = escapeLatex(e.institution || '');
        const loc = escapeLatex(e.location || '');
        const degree = escapeLatex(e.degree || '');
        const period = escapeLatex(e.period || e.graduationYear || '');
        return `    \\resumeSubheading\n      {${inst}}{${loc}}\n      {${degree}}{${period}}${buildBullets(e.bullets)}`;
    }).join('\n');
    return `%-----------EDUCATION-----------\n\\section{Education}\n  \\resumeSubHeadingListStart\n${items}\n  \\resumeSubHeadingListEnd`;
}

function buildExperienceSection(experience = []) {
    const entries = (experience || []).filter((e) => nonEmpty(e?.company) || nonEmpty(e?.role));
    if (!entries.length) return '';
    const items = entries.map((e) => {
        const company = escapeLatex(e.company || '');
        const period = escapeLatex(e.period || [e.startDate, e.endDate].filter(nonEmpty).join(' -- '));
        const role = escapeLatex(e.role || e.title || '');
        const loc = escapeLatex(e.location || '');
        return `    \\resumeSubheading\n      {${company}}{${period}}\n      {${role}}{${loc}}${buildBullets(e.bullets)}`;
    }).join('\n');
    return `%-----------EXPERIENCE-----------\n\\section{Experience}\n  \\resumeSubHeadingListStart\n${items}\n  \\resumeSubHeadingListEnd`;
}

function buildProjectsSection(projects = []) {
    const entries = (projects || []).filter((p) => nonEmpty(p?.title) || nonEmpty(p?.name));
    if (!entries.length) return '';
    const items = entries.map((p) => {
        const title = escapeLatex(p.title || p.name || '');
        const techStack = Array.isArray(p.techStack) ? p.techStack.join(', ') : (p.techStack || '');
        const techLatex = nonEmpty(techStack) ? ` $|$ \\emph{${escapeLatex(techStack)}}` : '';
        const year = escapeLatex(p.year || p.period || '');
        const heading = `    \\resumeProjectHeading\n      {\\textbf{${title}}${techLatex}}{${year}}`;
        // Project description (single string) becomes one bullet; bullets array becomes multiple.
        const bullets = Array.isArray(p.bullets) && p.bullets.length
            ? p.bullets
            : (nonEmpty(p.description) ? [p.description] : []);
        return `${heading}${buildBullets(bullets)}`;
    }).join('\n');
    return `%-----------PROJECTS-----------\n\\section{Projects}\n    \\resumeSubHeadingListStart\n${items}\n    \\resumeSubHeadingListEnd`;
}

function buildSkillsSection(skills = []) {
    const groups = (skills || [])
        .map((g) => ({
            category: g?.category || g?.label || '',
            items: Array.isArray(g?.items) ? g.items.filter(nonEmpty) : [],
        }))
        .filter((g) => g.items.length);
    if (!groups.length) return '';
    const lines = groups.map((g) => {
        const cat = nonEmpty(g.category) ? `\\textbf{${escapeLatex(g.category)}}{: ` : '';
        const close = nonEmpty(g.category) ? '}' : '';
        return `     ${cat}${escapeLatex(g.items.join(', '))}${close} \\\\`;
    }).join('\n');
    return `%-----------TECHNICAL SKILLS-----------\n\\section{Technical Skills}\n \\begin{itemize}[leftmargin=0.15in, label={}]\n    \\small{\\item{\n${lines}\n    }}\n \\end{itemize}`;
}

export async function buildJackRyanLatex(cvData = {}) {
    const personalInfo = cvData.personalInfo || {};
    const templatePath = path.join(TEMPLATE_ROOT, 'jack-ryan', 'jack-ryan.tex');
    const raw = await fs.readFile(templatePath, 'utf8');

    const fullName = escapeLatex(personalInfo.fullName || personalInfo.name || cvData.name || 'Candidate');
    const headingLine = buildHeadingLine(personalInfo);

    const replacements = {
        '{{FULL_NAME}}': fullName,
        '{{HEADING_LINE}}': headingLine,
        '{{EDUCATION_SECTION}}': buildEducationSection(cvData.education),
        '{{EXPERIENCE_SECTION}}': buildExperienceSection(cvData.experience || cvData.experiences),
        '{{PROJECTS_SECTION}}': buildProjectsSection(cvData.projects),
        '{{SKILLS_SECTION}}': buildSkillsSection(cvData.skills),
    };

    let out = raw;
    for (const [k, v] of Object.entries(replacements)) {
        out = out.split(k).join(v);
    }
    return out;
}

class LatexCompileError extends Error {
    constructor(message, { stdout = '', stderr = '', exitCode = null, missingBinary = false } = {}) {
        super(message);
        this.name = 'LatexCompileError';
        this.stdout = stdout;
        this.stderr = stderr;
        this.exitCode = exitCode;
        this.missingBinary = missingBinary;
    }
}

export { LatexCompileError };

// Compile a LaTeX source string to a PDF Buffer using pdflatex. Runs twice
// because some packages (titlesec / hyperref) want a second pass for refs.
// Uses a temp directory that is cleaned up regardless of outcome.
export async function compileLatexToPdf(latexSource, { jobName = 'cv' } = {}) {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gradlink-tex-'));
    const texFile = path.join(tmpDir, `${jobName}.tex`);
    const pdfFile = path.join(tmpDir, `${jobName}.pdf`);
    const logFile = path.join(tmpDir, `${jobName}.log`);

    try {
        await fs.writeFile(texFile, latexSource, 'utf8');

        const args = [
            '-interaction=nonstopmode',
            '-halt-on-error',
            '-no-shell-escape',
            `-output-directory=${tmpDir}`,
            `-jobname=${jobName}`,
            texFile,
        ];

        const runOnce = () => new Promise((resolve, reject) => {
            let stdout = '';
            let stderr = '';
            let proc;
            try {
                proc = spawn('pdflatex', args, { cwd: tmpDir, windowsHide: true });
            } catch (err) {
                reject(new LatexCompileError(
                    'pdflatex is not installed or not in PATH. Install MiKTeX (Windows) / TeX Live (Linux/macOS) and restart the server.',
                    { missingBinary: true },
                ));
                return;
            }
            proc.on('error', (err) => {
                if (err.code === 'ENOENT') {
                    reject(new LatexCompileError(
                        'pdflatex is not installed or not in PATH. Install MiKTeX (Windows) / TeX Live (Linux/macOS) and restart the server.',
                        { missingBinary: true },
                    ));
                } else {
                    reject(err);
                }
            });
            proc.stdout.on('data', (d) => { stdout += d.toString(); });
            proc.stderr.on('data', (d) => { stderr += d.toString(); });
            proc.on('close', async (code) => {
                if (code === 0) return resolve({ stdout, stderr });
                let logTail = '';
                try {
                    const log = await fs.readFile(logFile, 'utf8');
                    logTail = log.split('\n').slice(-40).join('\n');
                } catch { /* no log file */ }
                reject(new LatexCompileError(
                    `pdflatex exited with code ${code}.`,
                    { stdout, stderr: stderr || logTail, exitCode: code },
                ));
            });
        });

        await runOnce();
        await runOnce(); // second pass for any cross-references

        const pdf = await fs.readFile(pdfFile);
        return pdf;
    } finally {
        // Best-effort cleanup — never let a temp-dir failure mask a compile error.
        fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
}
