import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { FileDown, Eye, Palette, CheckCircle, Loader, FileText, Briefcase, GraduationCap, Code, Mail, Phone, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { buildCvViewModel, generateCvPdfBlob } from '../../lib/cvTemplates.js';
import TemplateThumbnail from '../../components/TemplateThumbnail.jsx';
import './DashboardPages.css';

const TEMPLATES = [
    { id: 'modern', name: 'Modern', desc: 'Clean & bold with accent colors', icon: '🎨', renderType: 'html', thumbnail: '/thumbnails/modern.svg' },
    // The picker's `classic` and `minimal` ids map to the engine's `executive` /
    // `compact` templates (see mapToHtmlEngineId), so they share thumbnails.
    { id: 'classic', name: 'Classic', desc: 'Traditional professional format', icon: '📄', renderType: 'html', thumbnail: '/thumbnails/executive.svg' },
    { id: 'minimal', name: 'Minimal', desc: 'Sleek, whitespace-focused design', icon: '✨', renderType: 'html', thumbnail: '/thumbnails/compact.svg' },
    { id: 'sentinel', name: 'Sentinel', desc: 'Sharp two-column layout with navy header and gold accent.', icon: '🛡️', category: 'Professional', renderType: 'html', thumbnail: '/thumbnails/sentinel.svg' },
    {
        id: 'jack-ryan',
        name: 'Jack Ryan',
        desc: 'Classic ATS-optimized LaTeX resume. Clean single-column format trusted by top recruiters.',
        icon: '📜',
        category: 'Professional',
        renderType: 'latex',
        thumbnail: '/thumbnails/jack-ryan.svg',
    },
];

const TEMPLATE_STYLES = {
    modern: {
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        headerBg: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        headerColor: '#ffffff',
        accentColor: '#6366f1',
        sectionBorder: '3px solid #6366f1',
        bodyBg: '#ffffff',
        textColor: '#1e293b',
        subtextColor: '#64748b',
    },
    classic: {
        fontFamily: "'Georgia', 'Times New Roman', serif",
        headerBg: '#1e293b',
        headerColor: '#ffffff',
        accentColor: '#1e293b',
        sectionBorder: '2px solid #1e293b',
        bodyBg: '#ffffff',
        textColor: '#1e293b',
        subtextColor: '#475569',
    },
    minimal: {
        fontFamily: "'Inter', 'Helvetica', sans-serif",
        headerBg: 'transparent',
        headerColor: '#0f172a',
        accentColor: '#94a3b8',
        sectionBorder: '1px solid #e2e8f0',
        bodyBg: '#ffffff',
        textColor: '#334155',
        subtextColor: '#94a3b8',
    },
    'sentinel': {
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        headerBg: '#0A1628',
        headerColor: '#ffffff',
        accentColor: '#C9A84C',
        sectionBorder: '1px solid #d8dadf',
        bodyBg: '#ffffff',
        textColor: '#1a202c',
        subtextColor: '#6b7280',
    },
};

// HTML-escape user / model-generated text before interpolating into the template string.
// Without this, anything that pollutes cv.summary / experience.details (e.g. via the AI
// service or a malicious uploaded CV) would be injected verbatim into the exported HTML/PDF.
const escHtml = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

function buildSentinelPreviewHTML(cv, userName) {
    const name = escHtml(userName || 'Your Name');
    const jobTitle = escHtml(cv?.jobTitle || cv?.personalInfo?.jobTitle || '');
    const summary = cv?.summary ? escHtml(cv.summary) : '';
    const experiences = cv?.experiences || [];
    const projects = cv?.projects || [];
    const education = cv?.education || [];
    const certifications = cv?.certifications || [];
    const languages = Array.isArray(cv?.languages)
        ? cv.languages.map((l) => (typeof l === 'string' ? l : [l.language || l.name, l.proficiency].filter(Boolean).join(' — '))).filter(Boolean)
        : [];

    const contactItems = [
        cv?.contact?.email, cv?.contact?.phone, cv?.contact?.linkedin,
        cv?.contact?.location, cv?.contact?.portfolio,
    ].filter(Boolean).map(escHtml);

    const skillGroups = Array.isArray(cv?.skillGroups) && cv.skillGroups.length
        ? cv.skillGroups
        : [
            ...(cv?.skills?.core?.length ? [{ label: 'Core', items: cv.skills.core }] : []),
            ...(cv?.skills?.additional?.length ? [{ label: 'Additional', items: cv.skills.additional }] : []),
        ];

    return `
    <div style="font-family:'Inter',system-ui,-apple-system,sans-serif;color:#1a202c;background:#fff;max-width:800px;margin:0 auto;font-size:11px;line-height:1.55;">
        <header style="background:#0A1628;color:#fff;padding:24px 32px 20px;border-bottom:3px solid #C9A84C;">
            <h1 style="margin:0;font-size:26px;font-weight:800;letter-spacing:3px;text-transform:uppercase;line-height:1.1;">${name}</h1>
            ${jobTitle ? `<p style="margin:6px 0 0;font-size:11px;font-weight:500;letter-spacing:2px;text-transform:uppercase;color:#C9A84C;">${jobTitle}</p>` : ''}
        </header>
        <div style="display:grid;grid-template-columns:30% 70%;">
            <aside style="background:#f6f7f9;padding:24px 20px 32px;border-right:1px solid #d8dadf;">
                ${contactItems.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;position:relative;">Contact</h2>
                        <ul style="list-style:none;padding:0;margin:0;">${contactItems.map(c => `<li style="font-size:10.5px;margin-bottom:5px;word-break:break-word;">${c}</li>`).join('')}</ul>
                    </section>` : ''}
                ${skillGroups.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Skills</h2>
                        ${skillGroups.map(g => `
                            <div style="margin-bottom:10px;">
                                ${g.label ? `<div style="font-size:9.5px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#0A1628;margin-bottom:4px;">${escHtml(g.label)}</div>` : ''}
                                <ul style="list-style:none;padding:0;margin:0;font-size:10.5px;">${(g.items || []).map(s => `<li style="margin-bottom:3px;">${escHtml(s)}</li>`).join('')}</ul>
                            </div>
                        `).join('')}
                    </section>` : ''}
                ${education.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Education</h2>
                        ${education.map(e => `<div style="font-size:10.5px;margin-bottom:8px;">${escHtml(e)}</div>`).join('')}
                    </section>` : ''}
                ${certifications.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Certifications</h2>
                        ${certifications.map(c => `<div style="font-size:10.5px;margin-bottom:8px;">${escHtml(c)}</div>`).join('')}
                    </section>` : ''}
                ${languages.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Languages</h2>
                        ${languages.map(l => `<div style="font-size:10.5px;margin-bottom:8px;">${escHtml(l)}</div>`).join('')}
                    </section>` : ''}
            </aside>
            <main style="padding:24px 28px 32px;">
                ${summary ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Professional Summary</h2>
                        <p style="margin:0;font-size:11px;line-height:1.65;color:#2d3748;">${summary}</p>
                    </section>` : ''}
                ${experiences.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Experience</h2>
                        ${experiences.map(exp => `
                            <article style="margin-bottom:14px;">
                                <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;">
                                    <div style="font-size:12.5px;font-weight:700;color:#0A1628;">${escHtml(exp.enhanced || exp.title || exp.company || 'Experience')}</div>
                                    ${exp.duration ? `<div style="font-size:10px;color:#6b7280;font-style:italic;white-space:nowrap;">${escHtml(exp.duration)}</div>` : ''}
                                </div>
                                ${exp.company ? `<div style="font-size:11px;font-weight:600;color:#374151;margin-bottom:4px;">${escHtml(exp.company)}</div>` : ''}
                                ${(exp.details && exp.details.length) ? `<ul style="margin:6px 0 0 16px;padding:0;">${exp.details.map(d => `<li style="font-size:10.5px;margin-bottom:3px;color:#2d3748;">${escHtml(d)}</li>`).join('')}</ul>` : ''}
                            </article>
                        `).join('')}
                    </section>` : ''}
                ${projects.length ? `
                    <section style="margin-bottom:20px;">
                        <h2 style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0A1628;padding-bottom:6px;border-bottom:1px solid #d8dadf;">Projects</h2>
                        ${projects.map(p => {
                            // Render every bullet, mirroring the other templates. Falls back
                            // to the single `description` field when no details array exists.
                            const bullets = Array.isArray(p.details) && p.details.length
                                ? p.details
                                : (p.description ? [p.description] : []);
                            return `
                            <article style="margin-bottom:10px;">
                                <div style="font-size:11.5px;font-weight:700;color:#0A1628;">${escHtml(p.enhanced || p.name || 'Project')}</div>
                                ${p.techStack ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;font-style:italic;">${escHtml(Array.isArray(p.techStack) ? p.techStack.join(' • ') : p.techStack)}</div>` : ''}
                                ${bullets.length ? `<ul style="margin:4px 0 0 16px;padding:0;">${bullets.map(d => `<li style="font-size:10.5px;margin-bottom:3px;color:#2d3748;">${escHtml(d)}</li>`).join('')}</ul>` : ''}
                            </article>`;
                        }).join('')}
                    </section>` : ''}
            </main>
        </div>
    </div>`;
}

function buildCVHTML(data, templateId, userName) {
    if (templateId === 'sentinel') {
        return buildSentinelPreviewHTML(data || {}, userName);
    }
    const style = TEMPLATE_STYLES[templateId];
    const cv = data;
    const name = escHtml(userName || 'Your Name');
    const skills = cv?.skills || {};
    const experiences = cv?.experiences || [];
    const projects = cv?.projects || [];
    const education = cv?.education || [];

    const isMinimal = templateId === 'minimal';

    return `
    <div style="font-family: ${style.fontFamily}; color: ${style.textColor}; max-width: 800px; margin: 0 auto; background: ${style.bodyBg}; line-height: 1.6;">
        <!-- Header -->
        <div style="background: ${style.headerBg}; color: ${style.headerColor}; padding: ${isMinimal ? '24px 0' : '32px 40px'}; ${isMinimal ? 'border-bottom: 2px solid #e2e8f0;' : 'border-radius: 0;'}">
            <h1 style="font-size: ${isMinimal ? '28px' : '26px'}; margin: 0 0 4px 0; font-weight: 700; letter-spacing: -0.5px;">${name}</h1>
            ${cv?.summary ? `<p style="font-size: 13px; margin: 8px 0 0 0; opacity: 0.9; line-height: 1.6; max-width: 650px;">${escHtml(cv.summary)}</p>` : ''}
        </div>

        <div style="padding: ${isMinimal ? '24px 0' : '24px 40px'};">
            <!-- Skills -->
            ${(skills.core?.length || skills.additional?.length) ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Technical Skills</h2>
                ${skills.core?.length ? `<div style="margin-bottom: 8px;">
                    <span style="font-weight: 600; font-size: 12px; color: ${style.subtextColor};">Core: </span>
                    <span style="font-size: 13px;">${skills.core.map(escHtml).join(' • ')}</span>
                </div>` : ''}
                ${skills.additional?.length ? `<div>
                    <span style="font-weight: 600; font-size: 12px; color: ${style.subtextColor};">Additional: </span>
                    <span style="font-size: 13px;">${skills.additional.map(escHtml).join(' • ')}</span>
                </div>` : ''}
                ${skills.suggested?.length ? `<div style="margin-top: 4px;">
                    <span style="font-weight: 600; font-size: 12px; color: ${style.subtextColor};">Recommended: </span>
                    <span style="font-size: 13px; font-style: italic; color: ${style.subtextColor};">${skills.suggested.map(escHtml).join(' • ')}</span>
                </div>` : ''}
            </div>` : ''}

            <!-- Experience -->
            ${experiences.length ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Experience</h2>
                ${experiences.map(exp => `
                    <div style="margin-bottom: 16px;">
                        <div style="font-weight: 600; font-size: 14px;">${escHtml(exp.enhanced || exp.title || '')}</div>
                        ${exp.company ? `<div style="font-size: 12px; color: ${style.subtextColor};">${escHtml(exp.company)}${exp.duration ? ` • ${escHtml(exp.duration)}` : ''}</div>` : ''}
                        ${exp.details?.length ? `<ul style="margin: 6px 0 0 16px; padding: 0;">
                            ${exp.details.map(d => `<li style="font-size: 13px; margin-bottom: 3px; color: ${style.textColor};">${escHtml(d)}</li>`).join('')}
                        </ul>` : ''}
                    </div>
                `).join('')}
            </div>` : ''}

            <!-- Projects -->
            ${projects.length ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Projects</h2>
                ${projects.map(proj => `
                    <div style="margin-bottom: 12px;">
                        <div style="font-weight: 600; font-size: 14px;">${escHtml(proj.enhanced || proj.name || '')}</div>
                        ${proj.description ? `<div style="font-size: 13px; color: ${style.subtextColor}; margin-top: 2px;">${escHtml(proj.description)}</div>` : ''}
                    </div>
                `).join('')}
            </div>` : ''}

            <!-- Education -->
            ${education.length ? `
            <div style="margin-bottom: 24px;">
                <h2 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: ${style.accentColor}; margin-bottom: 12px; padding-bottom: 8px; border-bottom: ${style.sectionBorder};">Education</h2>
                ${education.map(e => `<div style="font-size: 13px; margin-bottom: 4px;">${escHtml(e)}</div>`).join('')}
            </div>` : ''}
        </div>

        <!-- Footer -->
        <div style="text-align: center; padding: 16px 40px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8;">
            Enhanced by GradLink AI • ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}
        </div>
    </div>`;
}

// Map the picker's selectedTemplate id → the existing HTML/jsPDF engine's id.
// LaTeX templates do NOT go through this mapping — they're routed via the API.
function mapToHtmlEngineId(id) {
    if (id === 'classic') return 'executive';
    if (id === 'minimal') return 'compact';
    if (id === 'sentinel') return 'sentinel';
    return 'modern';
}

// Pack the in-memory CV shape into the shape buildJackRyanLatex expects.
// Pulled out of handleExportPDF so it's easy to extend if more LaTeX templates land.
function buildLatexCvPayload(cv, user) {
    const splitContact = (cv?.contact) || {};
    return {
        personalInfo: {
            fullName: user?.name || '',
            jobTitle: cv?.jobTitle || '',
            email: splitContact.email || user?.email || '',
            phone: splitContact.phone || user?.phone || '',
            location: splitContact.location || user?.location || '',
            linkedin: splitContact.linkedin || user?.linkedin || '',
            github: splitContact.github || user?.github || '',
            portfolio: splitContact.portfolio || user?.portfolio || '',
        },
        education: (cv?.education || []).map((e) => (typeof e === 'string'
            ? { institution: e }
            : {
                institution: e.institution || '',
                location: e.location || '',
                degree: e.degree || '',
                period: e.period || e.graduationYear || '',
                bullets: e.bullets || [],
            })),
        experience: (cv?.experiences || []).map((e) => ({
            company: e.company || '',
            role: e.title || e.role || '',
            period: e.duration || [e.startDate, e.endDate].filter(Boolean).join(' -- '),
            location: e.location || '',
            bullets: Array.isArray(e.details) ? e.details : [],
        })),
        projects: (cv?.projects || []).map((p) => ({
            title: p.name || p.title || '',
            techStack: Array.isArray(p.techStack) ? p.techStack : (p.techStack ? [p.techStack] : []),
            year: p.year || p.period || '',
            bullets: Array.isArray(p.details) && p.details.length
                ? p.details
                : (p.description ? [p.description] : []),
        })),
        skills: (Array.isArray(cv?.skillGroups) && cv.skillGroups.length
            ? cv.skillGroups
            : [
                ...(cv?.skills?.core?.length ? [{ category: 'Languages', items: cv.skills.core }] : []),
                ...(cv?.skills?.additional?.length ? [{ category: 'Frameworks & Tools', items: cv.skills.additional }] : []),
            ]
        ).map((g) => ({ category: g.category || g.label || '', items: g.items || [] })),
    };
}

export default function CVExportPage() {
    const { state, addToast, api } = useApp();
    const [selectedTemplate, setSelectedTemplate] = useState('modern');
    const [isExporting, setIsExporting] = useState(false);
    const previewRef = useRef(null);

    // Merge contact info from every place it might live so the export never
    // loses phone / linkedin / location just because the enhanced blob's
    // contact fields are empty. Mirrors the logic in CVEnhancePage.
    const cvData = state.enhancedCV
        ? {
            ...state.enhancedCV,
            contact: (() => {
                const enh = state.enhancedCV?.contact || {};
                const raw = state.cvData?.contact || {};
                const u = state.user || {};
                const pick = (...vals) => vals.find((v) => typeof v === 'string' && v.trim()) || '';
                return {
                    email: pick(enh.email, raw.email, u.email),
                    phone: pick(enh.phone, raw.phone, u.phone),
                    location: pick(enh.location, raw.location, u.location),
                    linkedin: pick(enh.linkedin, raw.linkedin, u.linkedin),
                    github: pick(enh.github, raw.github, u.github),
                    portfolio: pick(enh.portfolio, raw.portfolio, u.portfolio),
                };
            })(),
        }
        : null;
    const userName = state.user?.name || 'Your Name';
    const activeTemplate = TEMPLATES.find((t) => t.id === selectedTemplate);
    const isLatexTemplate = activeTemplate?.renderType === 'latex';

    const handleExportPDF = async () => {
        if (!cvData) {
            addToast('Please enhance your CV first', 'error');
            return;
        }

        const filename = `${userName.replace(/\s+/g, '_')}_CV_GradLink`;
        setIsExporting(true);

        try {
            let blob;
            if (isLatexTemplate) {
                // LaTeX pipeline — server compiles via pdflatex and returns a PDF blob.
                const payload = buildLatexCvPayload(cvData, state.user || {});
                blob = await api.exportLatexCV(selectedTemplate, payload);
            } else {
                // Existing HTML/jsPDF pipeline — unchanged.
                const engineTemplate = mapToHtmlEngineId(selectedTemplate);
                const viewModel = buildCvViewModel(cvData, state.user || {}, engineTemplate);
                blob = await generateCvPdfBlob(viewModel, engineTemplate);
            }

            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `${filename}.pdf`;
            anchor.click();
            URL.revokeObjectURL(url);
            addToast('PDF export ready', 'success');
        } catch (error) {
            addToast(error.message || 'Failed to export PDF', 'error');
        } finally {
            setIsExporting(false);
        }
    };

    if (!state.cvAnalysis) {
        return (
            <div className="page-cv-export">
                <div className="page-header">
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Export your enhanced CV as a professional PDF</p>
                </div>
                <div className="empty-state-card">
                    <div className="empty-state-icon"><FileText size={36} /></div>
                    <h3>No CV Analysis Found</h3>
                    <p>Please analyze and enhance your CV first before exporting.</p>
                    <a href="/dashboard/cv-analysis" className="btn btn-primary btn-lg">Go to CV Analysis</a>
                </div>
            </div>
        );
    }

    if (!cvData) {
        return (
            <div className="page-cv-export">
                <div className="page-header">
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Export your enhanced CV as a professional PDF</p>
                </div>
                <div className="empty-state-card">
                    <div className="empty-state-icon"><FileText size={36} /></div>
                    <h3>Enhancement Required</h3>
                    <p>Enhance your CV first so we can generate a polished, professional PDF.</p>
                    <a href="/dashboard/cv-enhance" className="btn btn-primary btn-lg">Go to CV Enhancement</a>
                </div>
            </div>
        );
    }

    return (
        <div className="page-cv-export">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">CV Export</h1>
                    <p className="page-subtitle">Download your enhanced CV as a beautifully formatted PDF</p>
                </div>
                <button className="btn btn-primary btn-lg" onClick={handleExportPDF} disabled={isExporting}>
                    {isExporting ? <><Loader size={18} className="spin" /> Generating...</> : <><FileDown size={18} /> Download PDF</>}
                </button>
            </motion.div>

            {/* Template Selector */}
            <motion.div className="export-templates" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <h3 className="export-section-title"><Palette size={18} /> Choose Template</h3>
                <div className="export-template-grid">
                    {TEMPLATES.map(tmpl => (
                        <div key={tmpl.id}
                            className={`export-template-card ${selectedTemplate === tmpl.id ? 'active' : ''}`}
                            onClick={() => setSelectedTemplate(tmpl.id)}
                            style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, position: 'relative' }}>
                            <TemplateThumbnail src={tmpl.thumbnail} alt={`${tmpl.name} preview`} />
                            <div className="export-template-name" style={{ fontWeight: 600 }}>{tmpl.name}</div>
                            <div className="export-template-desc" style={{ fontSize: 12, color: '#64748b', lineHeight: 1.4 }}>{tmpl.desc}</div>
                            {selectedTemplate === tmpl.id && <CheckCircle size={18} className="export-template-check" />}
                        </div>
                    ))}
                </div>
            </motion.div>

            {/* PDF Preview */}
            <motion.div className="export-preview-container" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="export-preview-header">
                    <Eye size={18} /> Live Preview
                </div>
                <div className="export-preview-wrapper">
                    {isLatexTemplate ? (
                        <div className="export-preview-content" style={{ padding: '48px 32px', textAlign: 'center' }}>
                            <div style={{ fontSize: 48, marginBottom: 12 }}>{activeTemplate?.icon || '📜'}</div>
                            <h3 style={{ margin: '0 0 8px' }}>{activeTemplate?.name}</h3>
                            <p style={{ color: '#64748b', maxWidth: 480, margin: '0 auto 16px' }}>
                                {activeTemplate?.desc}
                            </p>
                            <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>
                                LaTeX templates are compiled on the server. Click <strong>Download PDF</strong> to generate the document.
                            </p>
                        </div>
                    ) : (
                        <div ref={previewRef} className="export-preview-content"
                            dangerouslySetInnerHTML={{ __html: buildCVHTML(cvData, selectedTemplate, userName) }} />
                    )}
                </div>
            </motion.div>
        </div>
    );
}
