import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FileText, 
    Upload, 
    PlusCircle, 
    ArrowRight, 
    ArrowLeft, 
    Loader, 
    CheckCircle, 
    User, 
    Mail,
    Phone,
    GraduationCap, 
    Briefcase, 
    Code, 
    Award,
    Sparkles,
    Lock
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { CV_TEMPLATE_OPTIONS, SKILL_CATEGORIES, normalizeSkillGroups } from '../lib/cvTemplates.js';
import TemplateThumbnail from './TemplateThumbnail.jsx';

// Placeholder hints shown under each of the four professional-skills inputs.
// Worded to make sense for tech AND non-tech professions.
const SKILL_PLACEHOLDERS = {
    languages:   'e.g. Python, SQL, JavaScript  /  MATLAB, R  /  leave blank if not applicable',
    frameworks:  'e.g. React, Docker  /  Excel, SAP, Power BI  /  Figma, AutoCAD  /  HubSpot',
    coreSkills:  'e.g. Data Analysis  /  Financial Modeling  /  Patient Assessment  /  UI/UX Design',
    otherSkills: 'e.g. Project Management, Agile  /  Technical Writing  /  Client Management',
};

const STEPS = {
    INITIAL: 'INITIAL',
    TEMPLATE: 'TEMPLATE',
    UPLOAD: 'UPLOAD',
    BUILDER: 'BUILDER',
    PROCESSING: 'PROCESSING',
    RESULT: 'RESULT'
};

const TEMPLATES = CV_TEMPLATE_OPTIONS.map((template) => ({
    id: template.id,
    name: template.name,
    premium: false,
    desc: template.description,
    thumbnail: template.thumbnail,
}));

const BUILDER_STEPS = [
    { id: 'personal', title: 'Personal Info', icon: <User size={20} /> },
    { id: 'summary', title: 'Professional Summary', icon: <FileText size={20} /> },
    { id: 'education', title: 'Education', icon: <GraduationCap size={20} /> },
    { id: 'experience', title: 'Experience', icon: <Briefcase size={20} /> },
    { id: 'skills', title: 'Skills', icon: <Code size={20} /> },
    { id: 'projects', title: 'Projects', icon: <Award size={20} /> }
];

// Heuristic classifier — given a single skill string, pick which of the four
// canonical categories it most likely belongs to. Used only as a one-shot
// migration when the stored skills are in a single bucket (legacy data); the
// user can always re-organize manually after.
const LANGUAGE_TOKENS = /^(python|java|javascript|js|typescript|ts|c\+\+|c#|c|go|golang|rust|swift|kotlin|php|ruby|scala|perl|r|matlab|sql|nosql|html\/css|html|css|bash|shell|powershell|lua|haskell|dart|elixir|objective-c|sass|scss|less|xml|yaml|json|graphql|solidity|assembly|cobol|fortran|julia|f#|clojure|erlang|groovy|vb\.net)$/i;
const FRAMEWORK_TOKENS = /^(react|reactjs|react native|vue|vuejs|angular|nextjs|next\.js|nuxt|svelte|laravel|symfony|django|flask|fastapi|spring|spring boot|express|expressjs|node|node\.js|nodejs|deno|bun|rails|asp\.net|\.net|flutter|ionic|xamarin|tensorflow|pytorch|keras|scikit-learn|sklearn|pandas|numpy|opencv|huggingface|langchain|openai|docker|kubernetes|k8s|aws|azure|gcp|google cloud|firebase|terraform|ansible|jenkins|gitlab|github|github actions|circleci|git|svn|jira|trello|notion|figma|photoshop|illustrator|adobe xd|sketch|invision|canva|autocad|solidworks|revit|excel|microsoft excel|word|powerpoint|sap|salesforce|hubspot|mailchimp|sendgrid|stripe|twilio|paypal|power bi|tableau|looker|metabase|grafana|prometheus|datadog|new relic|splunk|elasticsearch|logstash|kibana|elk|kafka|redis|memcached|rabbitmq|mongodb|postgresql|postgres|mysql|mariadb|sqlite|oracle|sql server|sqlserver|cassandra|dynamodb|cosmos db|neo4j|jest|mocha|chai|cypress|selenium|playwright|puppeteer|webpack|vite|rollup|gulp|grunt|babel|eslint|prettier|burp suite|wireshark|nmap|metasploit|kali linux|kali|nessus|owasp zap|sqlmap|john the ripper|hashcat|ida pro|ghidra|tcpdump|snort|suricata|elastic siem|ibm qradar|qradar|crowdstrike|sentinel|carbon black|defender|symantec|mcafee|streamlit|gradio|pannellum|tailwind|tailwind css|bootstrap|material-ui|mui|chakra ui|ant design|styled components|jquery|d3|three\.js|webgl|pixi\.js|phaser|google maps api|google analytics|semrush|ahrefs|matplotlib|seaborn|plotly|bloomberg|reuters|quickbooks|xero)$/i;
const METHODOLOGY_TOKENS = /(agile|scrum|kanban|waterfall|lean|six sigma|project management|product management|leadership|team management|client management|customer success|technical writing|content writing|copywriting|public speaking|presentation|negotiation|sales|marketing|seo|sem|content marketing|email marketing|social media|community management|user research|stakeholder management|conflict resolution|mentoring|coaching|training|onboarding|recruitment|hiring|teamwork|collaboration|communication|problem solving|critical thinking|time management|attention to detail|adaptability|creativity|innovation|research|public relations|data entry|quality assurance|qa testing)/i;

function classifySkillHeuristic(skill) {
    const s = String(skill).toLowerCase().trim();
    if (!s) return null;
    if (LANGUAGE_TOKENS.test(s)) return 'languages';
    if (FRAMEWORK_TOKENS.test(s)) return 'frameworks';
    if (METHODOLOGY_TOKENS.test(s)) return 'otherSkills';
    // Default bucket — domain-specific skills (Data analysis, Network security,
    // Pentesting, Financial modeling, Patient assessment, etc.)
    return 'coreSkills';
}

// When the stored skill groups look like a legacy single-bucket dump
// (everything in "Core Skills" / "Other Skills" with the others empty),
// re-distribute the items into the four categories using the heuristic.
function autoSplitLegacySkills(groups) {
    // Already-categorized data has items spread across multiple categories that
    // line up with the canonical labels — leave that alone.
    const nonEmpty = groups.filter((g) => g.items.length);
    const inCoreOrOther = nonEmpty.every((g) => g.category === 'Core Skills' || g.category === 'Other Skills');
    if (!inCoreOrOther || nonEmpty.length === 0) return groups;

    const flat = nonEmpty.flatMap((g) => g.items);
    const buckets = { languages: [], frameworks: [], coreSkills: [], otherSkills: [] };
    for (const skill of flat) {
        const cat = classifySkillHeuristic(skill);
        if (cat && !buckets[cat].includes(skill)) buckets[cat].push(skill);
    }
    return SKILL_CATEGORIES
        .map((c) => ({ category: c.label, items: buckets[c.key] }))
        .filter((g) => g.items.length);
}

// Map state.enhancedCV (analyzer / API output shape) into the builder form shape.
// Both shapes use slightly different field names — without this mapping, clicking
// "Edit Details" lands on a completely empty form even though the user has a CV.
function mapEnhancedCvToBuilder(enhanced, user) {
    const safe = enhanced || {};

    // Map whatever skills shape the record has into the four-input form. Uses
    // normalizeSkillGroups() so legacy { core, additional } records still
    // populate the new fields, then re-categorizes if everything landed in one
    // bucket (which is what happens for any data saved before the four-category
    // form existed).
    const rawGroups = normalizeSkillGroups(safe.skillGroups || safe.skills);
    const groups = autoSplitLegacySkills(rawGroups);
    const skillsForm = SKILL_CATEGORIES.reduce((acc, c) => {
        const match = groups.find((g) => g.category === c.label);
        acc[c.key] = match ? match.items.join(', ') : '';
        return acc;
    }, {});

    const experience = (safe.experiences || []).map((e) => ({
        company: e.company || '',
        title: e.title || e.role || '',
        duration: e.duration || [e.startDate, e.endDate].filter(Boolean).join(' -- '),
        location: e.location || '',
        description: Array.isArray(e.details) ? e.details.join('\n') : (e.description || ''),
    }));

    // Pull a trailing year/range out of a free-text education string.
    // Matches "... 2022", "... 2020–2024", "... Aug 2018 — May 2022".
    const extractYear = (text) => {
        if (typeof text !== 'string') return { year: '', rest: text || '' };
        const match = text.match(/\s*\((\d{4}(?:\s*[-–—]\s*(?:\d{4}|Present|Now))?)\)\s*$/i)
            || text.match(/[\s,—–-]+(\d{4}(?:\s*[-–—]\s*(?:\d{4}|Present|Now))?)\s*$/i);
        if (!match) return { year: '', rest: text };
        return { year: match[1].trim(), rest: text.slice(0, match.index).replace(/[\s,—–-]+$/, '').trim() };
    };
    // Split a free-text education entry like "BSc CS from MIT" or
    // "Bachelor of CS — Cairo University" into { degree, school }.
    const splitEducationString = (text) => {
        if (typeof text !== 'string' || !text.trim()) return { degree: '', school: '' };
        const { year, rest } = extractYear(text.trim());
        const sep = rest.match(/\s+from\s+|\s+at\s+|\s+[—–-]\s+|,\s+/i);
        if (sep) {
            return {
                degree: rest.slice(0, sep.index).trim(),
                school: rest.slice(sep.index + sep[0].length).trim(),
                year,
            };
        }
        // No separator — put the whole thing in school (it's usually the
        // more prominent piece on a one-liner).
        return { degree: '', school: rest, year };
    };

    const education = (safe.education || []).map((edu) => {
        if (typeof edu === 'string') {
            return splitEducationString(edu);
        }
        return {
            school: edu.institution || edu.school || '',
            degree: edu.degree || '',
            year: edu.graduationYear || edu.period || edu.year || '',
        };
    });

    const projects = (safe.projects || []).map((p) => ({
        name: p.name || p.title || '',
        description: Array.isArray(p.details) && p.details.length
            ? p.details.join('\n')
            : (p.description || ''),
        tech: Array.isArray(p.techStack) ? p.techStack.join(', ') : (p.techStack || p.tech || ''),
        year: p.year || p.period || '',
    }));

    return {
        name: user?.name || '',
        email: safe.contact?.email || user?.email || '',
        phone: safe.contact?.phone || user?.phone || '',
        location: safe.contact?.location || user?.location || '',
        linkedin: safe.contact?.linkedin || user?.linkedin || '',
        summary: safe.summary || '',
        education: education.length ? education : [{ school: '', degree: '', year: '' }],
        experience: experience.length ? experience : [{ company: '', title: '', duration: '', location: '', description: '' }],
        skills: skillsForm,
        projects: projects.length ? projects : [{ name: '', description: '', tech: '', year: '' }],
        certifications: Array.isArray(safe.certifications) ? safe.certifications.join('\n') : (safe.certifications || ''),
    };
}

export default function CVWalkthrough({ onComplete, onCancel, initialStep = STEPS.INITIAL }) {
    const { state, api, addToast, dispatch } = useApp();
    const [step, setStep] = useState(initialStep);
    const [builderStep, setBuilderStep] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [uploadFile, setUploadFile] = useState(null);
    const [selectedTemplate, setSelectedTemplate] = useState('modern');
    const [path, setPath] = useState(null); // 'UPLOAD' or 'BUILDER'

    // Was the walkthrough opened directly into the builder (from "Edit Details")?
    // If so, Back from the first builder step should dismiss the whole walkthrough
    // rather than sending the user to a template-picker they never visited.
    const enteredViaBuilder = initialStep === STEPS.BUILDER;

    // Case 2 Form State — prefill from the user's existing enhanced CV when available
    // so re-opening "Edit Details" shows what they already have instead of a blank form.
    const [cvBuilderData, setCvBuilderData] = useState(() => {
        const fallback = state.enhancedCV
            || state.cvAnalysis?.extractedData
            || null;
        return mapEnhancedCvToBuilder(fallback, state.user);
    });
    const [errors, setErrors] = useState({});

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        console.log('📂 File selected:', file.name, file.size, file.type);
        setUploadFile(file);
        setStep(STEPS.PROCESSING);
        setIsProcessing(true);

        try {
            console.log('🚀 Uploading CV...');
            const data = await api.uploadCV(file);
            console.log('✅ Upload response:', data);
            
            if (data.success) {
                console.log('✨ Enhancing CV with template:', selectedTemplate);
                // Pass selected template to enhancement
                const enhanceData = await api.enhanceCV(data.analysis.id, selectedTemplate);
                console.log('✅ Enhance response:', enhanceData);
                
                if (enhanceData.success) {
                    onComplete(enhanceData.enhancedCV, data.analysis.id, selectedTemplate);
                }
            }
        } catch (err) {
            console.error('❌ Upload/Enhance failed:', err);
            addToast(err.message || 'Processing failed', 'error');
            setStep(STEPS.INITIAL);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleBuilderSubmit = async () => {
        setStep(STEPS.PROCESSING);
        setIsProcessing(true);

        try {
            const data = await api.generateCV({ ...cvBuilderData, template: selectedTemplate });
            if (data.success) {
                // Propagate the saved contact info (phone/location/linkedin/...) back into
                // state.user so the templates' fallback chain has access to it on the
                // very next render. Without this, the new fields persist server-side
                // but state.user wouldn't reflect them until the next /auth/me call.
                if (data.user) dispatch({ type: 'UPDATE_USER', payload: data.user });
                onComplete(data.enhancedCV, data.analysisId, selectedTemplate);
            }
        } catch (err) {
            addToast(err.message || 'Generation failed', 'error');
            setStep(STEPS.BUILDER);
        } finally {
            setIsProcessing(false);
        }
    };

    const updateFormData = (field, value, index = null, subfield = null) => {
        setErrors(prev => ({ ...prev, [index !== null && subfield ? `${field}.${index}.${subfield}` : field]: '' }));
        if (index !== null && subfield !== null) {
            const newList = [...cvBuilderData[field]];
            newList[index][subfield] = value;
            setCvBuilderData({ ...cvBuilderData, [field]: newList });
        } else {
            setCvBuilderData({ ...cvBuilderData, [field]: value });
        }
    };

    const addListItem = (field, emptyItem) => {
        setCvBuilderData({ ...cvBuilderData, [field]: [...cvBuilderData[field], emptyItem] });
    };

    const hasFilledEntry = (items, fields) => items.some(item => fields.every(field => String(item[field] || '').trim()));

    const validateBuilderStep = () => {
        const currentId = BUILDER_STEPS[builderStep].id;
        const nextErrors = {};

        if (currentId === 'personal') {
            if (!cvBuilderData.name.trim()) nextErrors.name = 'Full name is required.';
            if (!cvBuilderData.email.trim()) nextErrors.email = 'Email is required.';
            if (!cvBuilderData.phone.trim()) nextErrors.phone = 'Phone number is required.';
        }

        if (currentId === 'summary' && cvBuilderData.summary.trim().length < 50) {
            nextErrors.summary = 'Summary must be at least 50 characters.';
        }

        if (currentId === 'education' && !hasFilledEntry(cvBuilderData.education, ['school', 'degree'])) {
            nextErrors.education = 'Add at least one education entry with school and degree.';
        }

        if (currentId === 'experience' && !hasFilledEntry(cvBuilderData.experience, ['company', 'title', 'description'])) {
            nextErrors.experience = 'Add at least one experience entry with company, title, and description.';
        }

        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const goBack = () => {
        if (step === STEPS.UPLOAD) {
            setStep(STEPS.INITIAL);
            return;
        }
        if (step === STEPS.BUILDER) {
            if (builderStep > 0) {
                setBuilderStep(prev => prev - 1);
                return;
            }
            // First builder step. If the user entered the walkthrough straight
            // into the builder (Edit Details flow), dismiss the walkthrough back
            // to the parent page instead of dumping them on a template picker
            // they never visited.
            if (enteredViaBuilder && typeof onCancel === 'function') {
                onCancel();
                return;
            }
            setStep(STEPS.TEMPLATE);
        }
    };

    const goNext = () => {
        if (!validateBuilderStep()) return;
        setBuilderStep(prev => prev + 1);
    };

    const renderInitial = () => (
        <div className="walkthrough-step">
            <h2 className="walkthrough-question">Do you have a CV?</h2>
            <div className="walkthrough-options">
                <motion.div 
                    className="walkthrough-option"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                        setPath('UPLOAD');
                        setStep(STEPS.TEMPLATE);
                    }}
                >
                    <div className="option-icon">
                        <Upload size={32} />
                    </div>
                    <div className="option-title">Yes, I have one</div>
                    <div className="option-desc">Upload your PDF or DOCX file for professional formatting</div>
                </motion.div>

                <motion.div 
                    className="walkthrough-option"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                        setPath('BUILDER');
                        setStep(STEPS.TEMPLATE);
                    }}
                >
                    <div className="option-icon">
                        <PlusCircle size={32} />
                    </div>
                    <div className="option-title">No, build one</div>
                    <div className="option-desc">Use our smart guided builder to create an ATS-ready CV</div>
                </motion.div>
            </div>
        </div>
    );

    const renderTemplateSelection = () => (
        <div className="walkthrough-step">
            <button className="btn-back" onClick={() => setStep(STEPS.INITIAL)}>
                <ArrowLeft size={18} /> Back
            </button>
            <h2 className="walkthrough-question">Choose your Template</h2>
            <p className="walkthrough-desc">Select a layout that fits your professional style</p>
            
            <div className="template-grid mt-6">
                {TEMPLATES.map(t => {
                    const isPremium = t.premium;
                    const isUserPremium = state.subscription?.tier === 'pro' || state.subscription?.tier === 'premium';
                    const isLocked = isPremium && !isUserPremium;

                    return (
                        <div
                            key={t.id}
                            className={`template-card ${selectedTemplate === t.id ? 'active' : ''} ${isLocked ? 'locked' : ''}`}
                            onClick={() => !isLocked && setSelectedTemplate(t.id)}
                            data-template={t.id}
                            style={{
                                // Override .template-card's fixed aspect-ratio/overflow so the
                                // thumbnail + label both fit and the template name stays visible.
                                aspectRatio: 'auto',
                                overflow: 'visible',
                                height: 'auto',
                                position: 'relative',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8,
                                padding: 10,
                            }}
                        >
                            <div className="template-preview-img" style={{ position: 'relative' }}>
                                <TemplateThumbnail src={t.thumbnail} alt={`${t.name} preview`} />
                                {isLocked && (
                                    <div className="template-lock" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: 'rgba(15,23,42,0.85)', color: '#fff', padding: '8px 12px', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                        <Lock size={20} />
                                        <span style={{ fontSize: '10px', fontWeight: 'bold', marginTop: '4px', letterSpacing: '1px' }}>PRO</span>
                                    </div>
                                )}
                            </div>
                            <div className="template-name" style={{ padding: '4px 0 0', fontSize: '12px', textAlign: 'center', fontWeight: 'bold' }}>{t.name}</div>
                            {selectedTemplate === t.id && (
                                <div className="template-check" style={{ position: 'absolute', top: '8px', right: '8px', background: 'white', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }}>
                                    <CheckCircle size={16} color="var(--primary-500)" />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <button 
                className="btn btn-primary btn-lg mt-8"
                onClick={() => setStep(path === 'UPLOAD' ? STEPS.UPLOAD : STEPS.BUILDER)}
            >
                Continue with {TEMPLATES.find(t => t.id === selectedTemplate)?.name} <ArrowRight size={18} />
            </button>
        </div>
    );

    const renderUpload = () => (
        <div className="walkthrough-step">
            <button className="btn-back" onClick={() => setStep(STEPS.INITIAL)}>
                <ArrowLeft size={18} /> Back
            </button>
            <h2 className="walkthrough-question">Upload your CV</h2>
            <div className="upload-zone">
                <input 
                    type="file" 
                    id="cv-upload" 
                    hidden 
                    accept=".pdf,.docx" 
                    onChange={handleFileUpload}
                />
                <label htmlFor="cv-upload" className="upload-label">
                    <div className="upload-icon">
                        <FileText size={48} />
                    </div>
                    <h3>Click to select or drag and drop</h3>
                    <p>PDF or DOCX (Max 5MB)</p>
                </label>
            </div>
        </div>
    );

    const renderBuilder = () => {
        const currentBuilder = BUILDER_STEPS[builderStep];
        
        return (
            <div className="walkthrough-step">
                <div className="wizard-progress">
                    {BUILDER_STEPS.map((s, idx) => (
                        <div key={s.id} className={`progress-dot ${idx <= builderStep ? 'active' : ''}`}>
                            {s.icon}
                        </div>
                    ))}
                </div>

                <div className="wizard-form">
                    <h2 className="form-section-title">{currentBuilder.title}</h2>
                    
                    {currentBuilder.id === 'personal' && (
                        <div className="wizard-grid">
                            <div className="form-group">
                                <label>Full Name *</label>
                                <input 
                                    type="text" 
                                    value={cvBuilderData.name} 
                                    onChange={(e) => updateFormData('name', e.target.value)}
                                    placeholder="John Doe"
                                />
                                {errors.name && <span className="field-error">{errors.name}</span>}
                            </div>
                            <div className="form-group">
                                <label>Email *</label>
                                <input 
                                    type="email" 
                                    value={cvBuilderData.email} 
                                    onChange={(e) => updateFormData('email', e.target.value)}
                                    placeholder="john@example.com"
                                />
                                {errors.email && <span className="field-error">{errors.email}</span>}
                            </div>
                            <div className="form-group">
                                <label>Phone *</label>
                                <input 
                                    type="text" 
                                    value={cvBuilderData.phone} 
                                    onChange={(e) => updateFormData('phone', e.target.value)}
                                    placeholder="+1 234 567 890"
                                />
                                {errors.phone && <span className="field-error">{errors.phone}</span>}
                            </div>
                            <div className="form-group">
                                <label>Location</label>
                                <input 
                                    type="text" 
                                    value={cvBuilderData.location} 
                                    onChange={(e) => updateFormData('location', e.target.value)}
                                    placeholder="New York, NY"
                                />
                            </div>
                            <div className="form-group">
                                <label>LinkedIn</label>
                                <input
                                    type="text"
                                    value={cvBuilderData.linkedin}
                                    onChange={(e) => updateFormData('linkedin', e.target.value)}
                                    placeholder="linkedin.com/in/your-name"
                                />
                            </div>
                        </div>
                    )}

                    {currentBuilder.id === 'summary' && (
                        <div className="form-group">
                            <label>Professional Summary *</label>
                            <textarea
                                value={cvBuilderData.summary}
                                onChange={(e) => updateFormData('summary', e.target.value)}
                                placeholder="Write a focused summary of your experience, strengths, and target role..."
                                rows={6}
                            />
                            {errors.summary && <span className="field-error">{errors.summary}</span>}
                        </div>
                    )}

                    {currentBuilder.id === 'education' && (
                        <div className="dynamic-list">
                            {errors.education && <span className="field-error">{errors.education}</span>}
                            {cvBuilderData.education.map((edu, idx) => (
                                <div key={idx} className="list-item">
                                    <div className="wizard-grid">
                                        <div className="form-group">
                                            <label>School/University</label>
                                            <input 
                                                type="text" 
                                                value={edu.school} 
                                                onChange={(e) => updateFormData('education', e.target.value, idx, 'school')}
                                                placeholder="e.g. Stanford University"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Degree</label>
                                            <input 
                                                type="text" 
                                                value={edu.degree} 
                                                onChange={(e) => updateFormData('education', e.target.value, idx, 'degree')}
                                                placeholder="e.g. Bachelor of Science in CS"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <button className="btn btn-secondary btn-sm" onClick={() => addListItem('education', { school: '', degree: '', year: '' })}>
                                + Add Education
                            </button>
                        </div>
                    )}

                    {currentBuilder.id === 'experience' && (
                        <div className="dynamic-list">
                            {errors.experience && <span className="field-error">{errors.experience}</span>}
                            {cvBuilderData.experience.map((exp, idx) => (
                                <div key={idx} className="list-item">
                                    <div className="wizard-grid">
                                        <div className="form-group">
                                            <label>Company</label>
                                            <input
                                                type="text"
                                                value={exp.company}
                                                onChange={(e) => updateFormData('experience', e.target.value, idx, 'company')}
                                                placeholder="e.g. Google"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Title</label>
                                            <input
                                                type="text"
                                                value={exp.title}
                                                onChange={(e) => updateFormData('experience', e.target.value, idx, 'title')}
                                                placeholder="e.g. Software Engineer"
                                            />
                                        </div>
                                    </div>
                                    <div className="wizard-grid mt-2">
                                        <div className="form-group">
                                            <label>Duration / Timeline</label>
                                            <input
                                                type="text"
                                                value={exp.duration}
                                                onChange={(e) => updateFormData('experience', e.target.value, idx, 'duration')}
                                                placeholder="e.g. Jun 2022 — Present, 2020 — 2022, Summer 2024"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Location <span style={{ opacity: 0.6, fontWeight: 400 }}>(optional)</span></label>
                                            <input
                                                type="text"
                                                value={exp.location || ''}
                                                onChange={(e) => updateFormData('experience', e.target.value, idx, 'location')}
                                                placeholder="e.g. Cairo, Egypt or Remote"
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group mt-2">
                                        <label>Description (Achievements)</label>
                                        <textarea
                                            value={exp.description}
                                            onChange={(e) => updateFormData('experience', e.target.value, idx, 'description')}
                                            placeholder="Example: Increased customer satisfaction by 25% through implementing a new CRM system..."
                                            rows={4}
                                        />
                                    </div>
                                </div>
                            ))}
                            <button className="btn btn-secondary btn-sm" onClick={() => addListItem('experience', { company: '', title: '', duration: '', location: '', description: '' })}>
                                + Add Experience
                            </button>
                        </div>
                    )}

                    {currentBuilder.id === 'skills' && (
                        <>
                            <p className="walkthrough-desc" style={{ marginBottom: 12 }}>
                                List skills under each category. Comma-separated. Leave any category blank if it does not apply to your profession.
                            </p>
                            {SKILL_CATEGORIES.map((cat) => (
                                <div className="form-group" key={cat.key}>
                                    <label>{cat.label}</label>
                                    <textarea
                                        value={cvBuilderData.skills?.[cat.key] || ''}
                                        onChange={(e) => setCvBuilderData({
                                            ...cvBuilderData,
                                            skills: { ...(cvBuilderData.skills || {}), [cat.key]: e.target.value },
                                        })}
                                        placeholder={SKILL_PLACEHOLDERS[cat.key]}
                                        rows={2}
                                    />
                                </div>
                            ))}
                        </>
                    )}

                    {currentBuilder.id === 'projects' && (
                        <div className="dynamic-list">
                            {cvBuilderData.projects.map((proj, idx) => (
                                <div key={idx} className="list-item">
                                    <div className="wizard-grid">
                                        <div className="form-group">
                                            <label>Project Name</label>
                                            <input
                                                type="text"
                                                value={proj.name}
                                                onChange={(e) => updateFormData('projects', e.target.value, idx, 'name')}
                                                placeholder="e.g. E-commerce Platform"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Year <span style={{ opacity: 0.6, fontWeight: 400 }}>(optional)</span></label>
                                            <input
                                                type="text"
                                                value={proj.year || ''}
                                                onChange={(e) => updateFormData('projects', e.target.value, idx, 'year')}
                                                placeholder="e.g. 2025 or 2023 — 2024"
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group mt-2">
                                        <label>Tech Stack</label>
                                        <input
                                            type="text"
                                            value={proj.tech}
                                            onChange={(e) => updateFormData('projects', e.target.value, idx, 'tech')}
                                            placeholder="e.g. React, Node.js, MongoDB"
                                        />
                                    </div>
                                    <div className="form-group mt-2">
                                        <label>Description</label>
                                        <textarea
                                            value={proj.description}
                                            onChange={(e) => updateFormData('projects', e.target.value, idx, 'description')}
                                            placeholder="Describe what you built and the impact it had..."
                                            rows={3}
                                        />
                                    </div>
                                </div>
                            ))}
                            <button className="btn btn-secondary btn-sm" onClick={() => addListItem('projects', { name: '', description: '', tech: '', year: '' })}>
                                + Add Project
                            </button>
                        </div>
                    )}
                </div>

                <div className="wizard-actions">
                    <button 
                        className="btn btn-secondary" 
                        onClick={goBack}
                    >
                        <ArrowLeft size={18} /> Back
                    </button>
                    
                    {builderStep < BUILDER_STEPS.length - 1 ? (
                        <button 
                            className="btn btn-primary"
                            onClick={goNext}
                        >
                            Next Step <ArrowRight size={18} />
                        </button>
                    ) : (
                        <button 
                            className="btn btn-primary"
                            onClick={handleBuilderSubmit}
                        >
                            Generate My CV <Sparkles size={18} />
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const renderProcessing = () => (
        <div className="walkthrough-step processing-step">
            <div className="processing-animation">
                <Loader size={64} className="spin text-primary" />
                <div className="processing-glow" />
            </div>
            <h2 className="walkthrough-question">Formatting your professional CV...</h2>
            <div className="processing-status">
                <div className="status-item active">
                    <CheckCircle size={20} />
                    <span>Organizing sections</span>
                </div>
                <div className="status-item active">
                    <CheckCircle size={20} />
                    <span>Applying professional template</span>
                </div>
                <div className="status-item active">
                    <Loader size={20} className="spin" />
                    <span>Finalizing layout</span>
                </div>
            </div>
            <p className="processing-note">This only takes a few seconds.</p>
        </div>
    );

    return (
        <div className="cv-walkthrough">
            <AnimatePresence mode="wait">
                <motion.div
                    key={step === STEPS.BUILDER ? `${step}-${builderStep}` : step}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                >
                    {step === STEPS.INITIAL && renderInitial()}
                    {step === STEPS.TEMPLATE && renderTemplateSelection()}
                    {step === STEPS.UPLOAD && renderUpload()}
                    {step === STEPS.BUILDER && renderBuilder()}
                    {step === STEPS.PROCESSING && renderProcessing()}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
