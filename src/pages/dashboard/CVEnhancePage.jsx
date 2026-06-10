import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Copy, Eye, RefreshCw, FileText, Loader } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import CVWalkthrough from '../../components/CVWalkthrough.jsx';
import TemplateThumbnail from '../../components/TemplateThumbnail.jsx';
import { CV_TEMPLATE_OPTIONS, buildCvMarkup, buildCvStyles, buildCvViewModel, ensureActionBullet, generateCvDocxBlob, generateCvPdfBlob, getCvTextContent, rejoinHyphenSplitFragments } from '../../lib/cvTemplates.js';

// Clean a stored bullet list the same way the HTML/PDF view-model does:
// strip the "Delivered"/"Designed"/etc. prefix and re-merge fragments split
// at hyphens by the old pipeline. This keeps LaTeX output (Jack Ryan)
// consistent with the HTML/PDF templates.
function cleanStoredBullets(details = []) {
    const cleaned = (Array.isArray(details) ? details : [])
        .map((d) => ensureActionBullet(d))
        .filter(Boolean);
    return rejoinHyphenSplitFragments(cleaned);
}
import './DashboardPages.css';

export default function CVEnhancePage() {
    const { state, dispatch, addToast, api } = useApp();
    const [isEnhancing, setIsEnhancing] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(state.enhancedCV?.templateId || 'modern');
    const [showWalkthrough, setShowWalkthrough] = useState(!(state.enhancedCV || state.cvData));

    // Merge contact data from every place it might live: the enhanced CV
    // (most authoritative if filled), the original analysis's extractedData
    // (what the user typed into the builder), and finally the user record.
    // This is why phone / linkedin / location were going missing after a
    // "Refresh CV Content" — the enhanced blob's contact fields were empty
    // and nothing else was consulted.
    const mergedContact = (() => {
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
    })();

    const displayCV = state.enhancedCV
        ? { ...state.enhancedCV, contact: mergedContact, templateId: selectedTemplate }
        : {
            summary: state.cvData?.summary || '',
            contact: mergedContact,
            skills: {
                core: state.cvData?.skills || state.user?.manualSkills || [],
                additional: [],
                suggested: [],
            },
            experiences: state.cvData?.experiences || [],
            projects: state.cvData?.projects || [],
            education: state.cvData?.education || [],
            certifications: state.cvData?.certifications || [],
            atsScore: state.scores?.ats || state.scores?.overall || 0,
            templateId: selectedTemplate,
        };

    const viewModel = useMemo(
        () => buildCvViewModel({ ...displayCV, templateId: selectedTemplate }, state.user || {}, selectedTemplate),
        [displayCV, state.user, selectedTemplate]
    );
    const markup = useMemo(() => buildCvMarkup(viewModel, selectedTemplate), [viewModel, selectedTemplate]);
    const styles = useMemo(() => buildCvStyles(selectedTemplate), [selectedTemplate]);

    const handleWalkthroughComplete = (enhancedCV, analysisId, templateId) => {
        dispatch({ type: 'SET_ENHANCED_CV', payload: enhancedCV });
        if (templateId) setSelectedTemplate(templateId);
        setShowWalkthrough(false);
        addToast('CV formatted successfully', 'success');
    };

    const handleEnhance = async () => {
        if (!state.currentAnalysisId) {
            addToast('Please analyze your CV first', 'error');
            return;
        }

        setIsEnhancing(true);
        try {
            const data = await api.enhanceCV(state.currentAnalysisId, selectedTemplate);
            if (data.success) {
                dispatch({ type: 'SET_ENHANCED_CV', payload: data.enhancedCV });
                if (data.user) dispatch({ type: 'UPDATE_USER', payload: data.user });
                addToast('CV formatted successfully', 'success');
            }
        } catch (err) {
            // The server includes the underlying error message in err.data.error
            // when NODE_ENV=development. Surface it so we don't hide the real cause.
            const detail = err?.data?.error;
            const msg = detail ? `${err.message}: ${detail}` : (err.message || 'Formatting failed');
            console.error('[enhanceCV] failed:', err);
            addToast(msg, 'error');
        } finally {
            setIsEnhancing(false);
        }
    };

    const activeTemplate = CV_TEMPLATE_OPTIONS.find((t) => t.id === selectedTemplate);
    const isLatexTemplate = activeTemplate?.renderType === 'latex';

    const handleDownloadPdf = async () => {
        try {
            let blob;
            if (isLatexTemplate) {
                // LaTeX templates compile on the server. Build a normalized cvData payload
                // from the same fields the HTML/jsPDF pipeline uses, then POST it.
                const payload = {
                    personalInfo: {
                        fullName: state.user?.name || '',
                        jobTitle: displayCV?.jobTitle || '',
                        email: displayCV?.contact?.email || state.user?.email || '',
                        phone: displayCV?.contact?.phone || state.user?.phone || '',
                        location: displayCV?.contact?.location || state.user?.location || '',
                        linkedin: displayCV?.contact?.linkedin || state.user?.linkedin || '',
                        github: displayCV?.contact?.github || state.user?.github || '',
                        portfolio: displayCV?.contact?.portfolio || state.user?.portfolio || '',
                    },
                    education: (displayCV?.education || []).map((e) => (typeof e === 'string'
                        ? { institution: e }
                        : {
                            institution: e.institution || '',
                            location: e.location || '',
                            degree: e.degree || '',
                            period: e.period || e.graduationYear || '',
                            bullets: e.bullets || [],
                        })),
                    experience: (displayCV?.experiences || []).map((e) => ({
                        company: e.company || '',
                        role: e.title || e.role || '',
                        period: e.duration || [e.startDate, e.endDate].filter(Boolean).join(' -- '),
                        location: e.location || '',
                        bullets: cleanStoredBullets(e.details),
                    })),
                    projects: (displayCV?.projects || []).map((p) => ({
                        title: p.name || p.title || '',
                        techStack: Array.isArray(p.techStack) ? p.techStack : (p.techStack ? [p.techStack] : []),
                        year: p.year || p.period || '',
                        bullets: cleanStoredBullets(
                            Array.isArray(p.details) && p.details.length
                                ? p.details
                                : (p.description ? [p.description] : [])
                        ),
                    })),
                    skills: (Array.isArray(displayCV?.skillGroups) && displayCV.skillGroups.length
                        ? displayCV.skillGroups
                        : [
                            ...(displayCV?.skills?.core?.length ? [{ category: 'Languages', items: displayCV.skills.core }] : []),
                            ...(displayCV?.skills?.additional?.length ? [{ category: 'Frameworks & Tools', items: displayCV.skills.additional }] : []),
                        ]
                    ).map((g) => ({ category: g.category || g.label || '', items: g.items || [] })),
                };
                blob = await api.exportLatexCV(selectedTemplate, payload);
            } else {
                blob = await generateCvPdfBlob(viewModel, selectedTemplate);
            }
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `${(state.user?.name || 'cv').replace(/\s+/g, '_')}_${selectedTemplate}.pdf`;
            anchor.click();
            URL.revokeObjectURL(url);
            addToast('PDF export ready', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to export PDF', 'error');
        }
    };

    const handleDownloadDocx = async () => {
        try {
            const blob = await generateCvDocxBlob(viewModel);
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `${(state.user?.name || 'cv').replace(/\s+/g, '_')}_${selectedTemplate}.docx`;
            anchor.click();
            URL.revokeObjectURL(url);
            addToast('DOCX export ready', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to export DOCX', 'error');
        }
    };

    if (showWalkthrough) {
        return (
            <CVWalkthrough
                onComplete={handleWalkthroughComplete}
                onCancel={() => setShowWalkthrough(false)}
                initialStep={displayCV ? 'BUILDER' : 'INITIAL'}
            />
        );
    }

    return (
        <div className="page-cv-enhance">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <div>
                    <h1 className="page-title">Download / Enhance CV</h1>
                    <p className="page-subtitle">Choose one of the ATS-safe templates and export as PDF or DOCX.</p>
                </div>
                <button className="btn btn-secondary" onClick={() => setShowWalkthrough(true)}>
                    <RefreshCw size={18} /> Edit Details
                </button>
            </motion.div>

            <div className="enhance-content-grid">
                <div className="cv-preview-section">
                    <div className="section-card">
                        <div className="card-header">
                            <h3 className="card-title"><Eye size={20} /> CV Preview</h3>
                            <div className="card-actions">
                                <button className="btn btn-sm btn-secondary" onClick={() => navigator.clipboard.writeText(getCvTextContent(viewModel))}>
                                    <Copy size={16} /> Copy Text
                                </button>
                            </div>
                        </div>
                        <div id="cv-export-preview">
                            <style>{styles}</style>
                            <div dangerouslySetInnerHTML={{ __html: markup }} />
                        </div>
                    </div>
                </div>

                <div className="enhance-sidebar">
                    <div className="section-card">
                        <h3 className="card-title"><FileText size={20} /> Templates</h3>
                        <div className="template-grid">
                            {CV_TEMPLATE_OPTIONS.map((template) => (
                                <button
                                    key={template.id}
                                    type="button"
                                    className={`template-card ${selectedTemplate === template.id ? 'active' : ''}`}
                                    data-template={template.id}
                                    onClick={() => setSelectedTemplate(template.id)}
                                    style={{
                                        // Override .template-card's fixed aspect-ratio/overflow rules
                                        // so the thumbnail + name both fit and the name is visible.
                                        aspectRatio: 'auto',
                                        overflow: 'visible',
                                        height: 'auto',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'stretch',
                                        gap: 10,
                                        padding: 10,
                                        cursor: 'pointer',
                                    }}
                                >
                                    <TemplateThumbnail src={template.thumbnail} alt={`${template.name} preview`} />
                                    <div className="template-name" style={{ textAlign: 'center', fontWeight: 600, fontSize: 13 }}>{template.name}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="section-card">
                        <h3 className="card-title">Export</h3>
                        <div style={{ display: 'grid', gap: 12 }}>
                            <button className="btn btn-primary btn-lg" onClick={handleEnhance} disabled={isEnhancing}>
                                {isEnhancing ? <Loader size={18} className="spin" /> : 'Refresh CV Content'}
                            </button>
                            <button className="btn btn-secondary btn-lg" onClick={handleDownloadPdf}>
                                <Download size={18} /> Export PDF
                            </button>
                            <button className="btn btn-secondary btn-lg" onClick={handleDownloadDocx}>
                                <Download size={18} /> Export DOCX
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
