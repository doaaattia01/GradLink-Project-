import dotenv from 'dotenv';
dotenv.config();
import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfLib = require('pdf-parse');
const PDFParse = pdfLib.PDFParse || pdfLib.default?.PDFParse;
const pdfLegacy = typeof pdfLib === 'function' ? pdfLib : (pdfLib.default && typeof pdfLib.default === 'function' ? pdfLib.default : null);
const mammoth = require('mammoth');
const LETTER_TOKEN_REGEX = /\p{L}{2,}/gu;
const BULLET_REGEX = /(?:^|\n)\s*[-*•▪●◦]\s+\S+/m;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_REGEX = /(?:\+?\d[\d\s\-()]{6,}\d)/;
const PROFILE_URL_REGEX = /\b(?:linkedin\.com\/|github\.com\/|gitlab\.com\/|behance\.net\/|dribbble\.com\/|portfolio|website|www\.)\S*/i;
const CV_SECTION_REGEX = /\b(?:experience|work experience|professional experience|relevant experience|employment|employment history|work history|career history|education|academic background|skills|technical skills|core competencies|competencies|tools(?:\s*&\s*technologies)?|technologies|projects|project experience|summary|professional summary|career summary|career objective|objective|contact|profile|professional profile|resume|curriculum vitae|certifications|certificates|achievements|languages|volunteer(?:ing| experience)?|training|internships?)\b/gi;
const CV_SECTION_TEST_REGEX = /\b(?:experience|work experience|professional experience|relevant experience|employment|employment history|work history|career history|education|academic background|skills|technical skills|core competencies|competencies|tools(?:\s*&\s*technologies)?|technologies|projects|project experience|summary|professional summary|career summary|career objective|objective|contact|profile|professional profile|resume|curriculum vitae|certifications|certificates|achievements|languages|volunteer(?:ing| experience)?|training|internships?)\b/i;
const CV_SECTION_HEADING_LINE_REGEX = /^(?:work experience|professional experience|relevant experience|employment history|work history|career history|experience|education|academic background|technical skills|core competencies|tools(?:\s*&\s*technologies)?|skills|technologies|projects|project experience|professional summary|career summary|career objective|professional profile|summary|profile|objective|contact|certifications|certificates|achievements|languages|volunteer(?:ing| experience)?|training|internships?|resume|curriculum vitae)$/i;
const ROLE_SIGNAL_REGEX = /\b(?:developer|engineer|designer|analyst|manager|intern|specialist|consultant|architect|administrator|coordinator|technician|cybersecurity|network|software|data|frontend|front-end|backend|back-end|full\s*stack|it support|support engineer|qa|tester|accountant|marketing|sales|hr|human resources|product manager|project manager|teacher|research assistant)\b/i;
const EDUCATION_EXPERIENCE_REGEX = /\b(?:university|college|bachelor|master|degree|gpa|experience|employment|worked|company|responsible|internship|internships|education|certification|project|projects|client|team|role|position)\b/i;
const TIMELINE_REGEX = /\b(?:\d{4}\s*[-–/]\s*(?:\d{4}|present|current|now)|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{4}|\d+\+?\s+years?|present|current)\b/i;
const TOOL_SIGNAL_REGEX = /\b(?:javascript|typescript|react|angular|vue|node(?:\.js)?|python|java|c\+\+|c#|html|css|sql|mysql|postgres(?:ql)?|mongodb|docker|kubernetes|aws|azure|gcp|git|linux|excel|tableau|power bi|figma|photoshop|illustrator|tensorflow|pytorch|jira|salesforce|sap|quickbooks|wordpress|shopify|seo|canva)\b/gi;
const PAGE_MARKER_ONLY_REGEX = /^(?:--\s*\d+\s+of\s+\d+\s*--\s*)+$/i;

// ========== CONFIGURATION ==========
let openai = null;
let geminiModel = null;
let geminiFallbackModel = null;

if (process.env.OPENAI_API_KEY) {
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

if (process.env.GEMINI_API_KEY) {
    const key = process.env.GEMINI_API_KEY.trim();
    console.log('🔑 Gemini API Key detected (configured)');
    const genAI = new GoogleGenerativeAI(key);
    geminiModel = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
    geminiFallbackModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
} else {
    console.warn("⚠️ GEMINI_API_KEY is missing from .env");
}

const PROVIDER = (process.env.AI_PROVIDER || 'gemini').split('#')[0].trim().toLowerCase();

// ========== TEXT EXTRACTION ==========

function normalizeExtractedCvText(text) {
    return String(text || '')
        .replace(/\u0000/g, ' ')
        .replace(/\u00a0/g, ' ')
        .replace(/â€¢|â—¦|â–ª|â—/g, '•')
        .replace(/\r/g, '\n')
        .replace(/([\p{L}])-\n([\p{L}])/gu, '$1$2')
        .split('\n')
        .map((line) => line.replace(/\b(?:[\p{L}] ){2,}[\p{L}]\b/gu, (match) => match.replace(/ /g, '')))
        .join('\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function getTextSignal(text) {
    const normalized = normalizeExtractedCvText(text);
    const alphaTokens = normalized.match(LETTER_TOKEN_REGEX) || [];
    const uniqueTokens = new Set(alphaTokens.map((token) => token.toLowerCase()));
    const lines = normalized
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    const meaningfulLines = lines.filter((line) => (line.match(LETTER_TOKEN_REGEX) || []).length >= 2);
    return {
        normalized,
        charCount: normalized.replace(/\s+/g, '').length,
        alphaTokenCount: alphaTokens.length,
        uniqueTokenCount: uniqueTokens.size,
        lineCount: lines.length,
        meaningfulLineCount: meaningfulLines.length,
    };
}

function countResumeSectionHeadings(text) {
    const headings = new Set();
    text
        .split('\n')
        .map((line) => line.trim().replace(/[:|•\-–]+$/g, '').replace(/\s+/g, ' '))
        .filter(Boolean)
        .forEach((line) => {
            if (line.length > 48) return;
            if (CV_SECTION_HEADING_LINE_REGEX.test(line)) {
                headings.add(line.toLowerCase());
            }
        });
    return headings.size;
}

function scoreExtractedTextQuality(text) {
    const signal = getTextSignal(text);
    return (signal.charCount) + (signal.alphaTokenCount * 4) + (signal.uniqueTokenCount * 2);
}

function hasParseableCvContentLegacy(text) {
    const signal = getTextSignal(text);
    const normalized = signal.normalized;
    const hasContactInfo = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(normalized) ||
        /(?:\+?\d[\d\s\-()]{6,}\d)/.test(normalized);
    const sectionCount = countResumeSectionHeadings(normalized);
    const skillMentions = extractSkillsLocal(normalized).length;
    const hasBulletLikeContent = /(?:^|\n)\s*[-*•]\s+\w+/m.test(normalized);
    const hasRoleSignals = /\b(?:developer|engineer|designer|analyst|manager|intern|specialist|consultant)\b/i.test(normalized);
    const hasEducationOrExperienceSignal = /\b(?:university|college|bachelor|master|degree|gpa|experience|employment|worked|company)\b/i.test(normalized);

    let signalCount = 0;
    if (hasContactInfo) signalCount += 1;
    if (sectionCount >= 1) signalCount += 1;
    if (skillMentions >= 2) signalCount += 1;
    if (hasBulletLikeContent) signalCount += 1;
    if (hasRoleSignals) signalCount += 1;
    if (hasEducationOrExperienceSignal) signalCount += 1;

    if (signal.charCount < 30 || signal.alphaTokenCount < 6) {
        return false;
    }

    if (
        signal.charCount >= 160 &&
        signal.alphaTokenCount >= 30 &&
        signal.uniqueTokenCount >= 18 &&
        signal.meaningfulLineCount >= 4
    ) {
        return true;
    }

    if (signal.charCount >= 85 && signal.alphaTokenCount >= 12 && (signalCount >= 1 || signal.uniqueTokenCount >= 10)) {
        return true;
    }

    if (signal.charCount >= 55 && signalCount >= 2) {
        return true;
    }

    return signal.charCount >= 40 && signalCount >= 3;
}

export function getCvContentDiagnostics(text) {
    const signal = getTextSignal(text);
    const normalized = signal.normalized;
    const hasContactInfo = EMAIL_REGEX.test(normalized) || PHONE_REGEX.test(normalized) || PROFILE_URL_REGEX.test(normalized);
    const sectionCount = countResumeSectionHeadings(normalized);
    const skillMentions = extractSkillsLocal(normalized).length;
    const toolSignalMatches = normalized.match(TOOL_SIGNAL_REGEX) || [];
    const toolSignalCount = new Set(toolSignalMatches.map((tool) => tool.toLowerCase())).size;
    const hasBulletLikeContent = BULLET_REGEX.test(normalized);
    const hasRoleSignals = ROLE_SIGNAL_REGEX.test(normalized);
    const hasEducationOrExperienceSignal = EDUCATION_EXPERIENCE_REGEX.test(normalized);
    const hasTimelineSignals = TIMELINE_REGEX.test(normalized);

    const contentBlocks =
        extractExperiencesLocal(normalized).length +
        extractProjectsLocal(normalized).length +
        extractEducationLocal(normalized).length;

    const evidence = {
        textVolume: signal.charCount >= 140 && signal.alphaTokenCount >= 28 && signal.uniqueTokenCount >= 16,
        contact: hasContactInfo,
        sections: sectionCount >= 1,
        multipleSections: sectionCount >= 2,
        skills: skillMentions >= 2 || toolSignalCount >= 3,
        bullets: hasBulletLikeContent,
        role: hasRoleSignals,
        educationOrExperience: hasEducationOrExperienceSignal,
        timeline: hasTimelineSignals,
        contentBlocks: contentBlocks >= 1,
        structuredBlocks: contentBlocks >= 2,
        multiLine: signal.meaningfulLineCount >= 4,
    };
    const evidenceScore = Object.values(evidence).filter(Boolean).length;
    const structuralSignalCount = [
        evidence.contact,
        evidence.sections,
        evidence.bullets,
        evidence.timeline,
    ].filter(Boolean).length;
    const semanticSignalCount = [
        evidence.skills,
        evidence.role,
        evidence.educationOrExperience,
    ].filter(Boolean).length;
    const signalCount = evidenceScore;

    if (signal.charCount < 30 || signal.alphaTokenCount < 6) {
        return {
            parseable: false,
            reasons: ['too-short-after-extraction'],
            signal,
            signalCount,
            sectionCount,
            skillMentions,
            toolSignalCount,
            contentBlocks,
            evidence,
            evidenceScore,
        };
    }

    if (
        signal.charCount >= 220 &&
        signal.alphaTokenCount >= 40 &&
        structuralSignalCount >= 2 &&
        semanticSignalCount >= 1
    ) {
        return {
            parseable: true,
            reasons: ['strong-resume-signal'],
            signal,
            signalCount,
            sectionCount,
            skillMentions,
            toolSignalCount,
            contentBlocks,
            evidence,
            evidenceScore,
            structuralSignalCount,
            semanticSignalCount,
        };
    }

    if (
        signal.charCount >= 110 &&
        signal.alphaTokenCount >= 18 &&
        (
            (structuralSignalCount >= 2 && semanticSignalCount >= 1) ||
            (evidence.contact && (evidence.sections || evidence.role || evidence.timeline)) ||
            (evidence.sections && (evidence.skills || evidence.role || evidence.timeline || contentBlocks >= 1))
        )
    ) {
        return {
            parseable: true,
            reasons: ['resume-evidence-score'],
            signal,
            signalCount,
            sectionCount,
            skillMentions,
            toolSignalCount,
            contentBlocks,
            evidence,
            evidenceScore,
            structuralSignalCount,
            semanticSignalCount,
        };
    }

    if (
        signal.charCount >= 75 &&
        signal.alphaTokenCount >= 12 &&
        (
            (evidence.contact && evidence.sections) ||
            (evidence.sections && evidence.timeline && (evidence.role || evidence.skills)) ||
            (evidence.skills && evidence.educationOrExperience && evidence.multiLine && structuralSignalCount >= 1)
        )
    ) {
        return {
            parseable: true,
            reasons: ['compact-resume-structure'],
            signal,
            signalCount,
            sectionCount,
            skillMentions,
            toolSignalCount,
            contentBlocks,
            evidence,
            evidenceScore,
            structuralSignalCount,
            semanticSignalCount,
        };
    }

    const parseable = (
        (
            signal.charCount >= 90 &&
            signal.alphaTokenCount >= 16 &&
            structuralSignalCount >= 2 &&
            semanticSignalCount >= 1 &&
            evidenceScore >= 5
        ) ||
        (
            signal.charCount >= 120 &&
            signal.alphaTokenCount >= 20 &&
            evidence.contact &&
            semanticSignalCount >= 1 &&
            (evidence.sections || evidence.timeline || evidence.bullets)
        ) ||
        (structuralSignalCount >= 1 && hasParseableCvContentLegacy(normalized))
    );

    return {
        parseable,
        reasons: [parseable ? 'structured-cv-content' : 'insufficient-resume-evidence'],
        signal,
        signalCount,
        sectionCount,
        skillMentions,
        toolSignalCount,
        contentBlocks,
        evidence,
        evidenceScore,
        structuralSignalCount,
        semanticSignalCount,
    };
}

export function hasParseableCvContent(text) {
    return getCvContentDiagnostics(text).parseable;
}

export async function extractTextFromFile(buffer, mimetype, filename) {
    console.log(`📄 Extracting text from ${filename} (${mimetype}, ${buffer.length} bytes)`);
    try {
        const ext = filename.split('.').pop().toLowerCase();

        if (mimetype === 'application/pdf' || ext === 'pdf') {
            if (!PDFParse && !pdfLegacy) {
                throw new Error('pdf-parse library missing or incompatible');
            }

            const attempts = [];

            if (PDFParse) {
                try {
                    console.log('📦 Using PDFParse class (v2.x)');
                    const parser = new PDFParse({ data: buffer });
                    const result = await parser.getText();
                    attempts.push({
                        source: 'pdf-parse-v2',
                        text: normalizeExtractedCvText(result?.text || ''),
                    });
                } catch (error) {
                    console.warn(`⚠️ PDFParse class extraction failed for ${filename}: ${error.message || error}`);
                }
            }

            if (pdfLegacy) {
                try {
                    console.log('📦 Using pdfLegacy function (v1.x)');
                    const result = await pdfLegacy(buffer);
                    attempts.push({
                        source: 'pdf-parse-legacy',
                        text: normalizeExtractedCvText(result?.text || ''),
                    });
                } catch (error) {
                    console.warn(`⚠️ pdfLegacy extraction failed for ${filename}: ${error.message || error}`);
                }
            }

            const bestAttempt = attempts
                .map((attempt) => ({ ...attempt, quality: scoreExtractedTextQuality(attempt.text) }))
                .sort((left, right) => right.quality - left.quality)[0];

            const extractedText = bestAttempt?.text || '';
            if (!extractedText) {
                const pdfError = new Error('PDF appears to be image-based or contains no selectable text');
                pdfError.code = 'PDF_IMAGE_BASED';
                pdfError.parser = bestAttempt?.source || 'none';
                throw pdfError;
            }

            const signal = getTextSignal(extractedText);
            console.log('CV PDF extraction summary', {
                fileName: filename,
                parser: bestAttempt?.source || 'unknown',
                mimeType: mimetype,
                extension: ext,
                extractedTextLength: signal.charCount,
                alphaTokens: signal.alphaTokenCount,
                uniqueTokens: signal.uniqueTokenCount,
            });
            if (PAGE_MARKER_ONLY_REGEX.test(signal.normalized) || signal.charCount < 25 || signal.alphaTokenCount < 6) {
                const pdfLowTextError = new Error('PDF contains too little readable text for CV analysis');
                pdfLowTextError.code = 'PDF_TEXT_TOO_LOW';
                pdfLowTextError.parser = bestAttempt?.source || 'unknown';
                throw pdfLowTextError;
            }
            console.log(`📏 PDF extracted text length=${signal.charCount} alphaTokens=${signal.alphaTokenCount} uniqueTokens=${signal.uniqueTokenCount}`);
            if (signal.charCount < 25 || signal.alphaTokenCount < 6) {
                console.warn(`âš ï¸ PDF text extraction produced very little text for ${filename}; deferring final validity decision to CV parser`);
            }

            console.log(`✅ Extracted ${extractedText.length} chars from PDF via ${bestAttempt.source}`);
            return extractedText;
        }

        if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === 'docx') {
            if (!mammoth || typeof mammoth.extractRawText !== 'function') throw new Error('mammoth library not loaded correctly');
            const result = await mammoth.extractRawText({ buffer });
            const extractedText = normalizeExtractedCvText(result.value || '');
            const signal = getTextSignal(extractedText);
            console.log('CV DOCX extraction summary', {
                fileName: filename,
                parser: 'mammoth',
                mimeType: mimetype,
                extension: ext,
                extractedTextLength: signal.charCount,
                alphaTokens: signal.alphaTokenCount,
                uniqueTokens: signal.uniqueTokenCount,
            });
            console.log(`📏 DOCX extracted text length=${signal.charCount} alphaTokens=${signal.alphaTokenCount} uniqueTokens=${signal.uniqueTokenCount}`);
            if (!extractedText) {
                const docxError = new Error('DOCX contains no readable text');
                docxError.code = 'DOCX_NO_TEXT';
                docxError.parser = 'mammoth';
                throw docxError;
            }
            if (signal.charCount < 25 || signal.alphaTokenCount < 6) {
                const docxLowTextError = new Error('DOCX contains too little readable text for CV analysis');
                docxLowTextError.code = 'DOCX_TEXT_TOO_LOW';
                docxLowTextError.parser = 'mammoth';
                throw docxLowTextError;
            }
            if (signal.charCount < 25 || signal.alphaTokenCount < 6) {
                console.warn(`âš ï¸ DOCX text extraction produced very little text for ${filename}; deferring final validity decision to CV parser`);
            }
            console.log(`✅ Extracted ${extractedText.length} chars from DOCX`);
            return extractedText;
        }

        throw new Error('Unsupported file type: ' + mimetype);
    } catch (error) {
        console.error('❌ Text extraction error:', error.code || error.message || error);
        const extractionError = new Error(`Failed to extract text: ${error.message || 'Unknown error'}`);
        extractionError.code = error.code || 'TEXT_EXTRACTION_FAILED';
        extractionError.parser = error.parser;
        throw extractionError;
    }
}

// ========== GENERATIVE AI ENGINE ==========

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';

// Ollama availability cache — avoids repeated slow timeouts
let ollamaAvailable = null;    // null = unknown, true = works, false = down
let ollamaCheckedAt = 0;
const OLLAMA_CHECK_TTL = 60000; // Re-check every 60 seconds

// Map system message keywords to the appropriate Ollama model
function selectOllamaModel(systemMessage) {
    const msg = (systemMessage || '').toLowerCase();
    if (msg.includes('interview') || msg.includes('question') || msg.includes('evaluat')) return 'gradlink-interviewer';
    if (msg.includes('cv') || msg.includes('resume') || msg.includes('analy') || msg.includes('enhance') || msg.includes('ats')) return 'gradlink-cv-analyzer';
    if (msg.includes('recruit') || msg.includes('outreach')) return 'gradlink-recruiter';
    return 'gradlink-advisor';
}

async function checkOllamaAvailability() {
    // Use cached result if recent
    if (ollamaAvailable !== null && Date.now() - ollamaCheckedAt < OLLAMA_CHECK_TTL) {
        return ollamaAvailable;
    }
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000); // 5s check
        const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: controller.signal });
        clearTimeout(timeout);
        ollamaAvailable = res.ok;
        ollamaCheckedAt = Date.now();
        if (res.ok) console.log('✅ Ollama is available');
        return ollamaAvailable;
    } catch {
        ollamaAvailable = false;
        ollamaCheckedAt = Date.now();
        console.warn('⚠️ Ollama is not available (health check failed)');
        return false;
    }
}

function normalizeOllamaError(error, model) {
    const rawMessage = error?.message || 'Unknown Ollama error';
    const normalized = new Error('Ollama service is unavailable right now.');
    normalized.code = 'OLLAMA_UNAVAILABLE';

    if (error?.name === 'AbortError') {
        normalized.message = `Ollama request timed out while using model "${model}".`;
        return normalized;
    }
    if (/ECONNREFUSED|fetch failed|Failed to fetch|network/i.test(rawMessage)) {
        normalized.message = `Ollama server is not reachable at ${OLLAMA_BASE}.`;
        return normalized;
    }
    if (/model.*not found|pull model|404/i.test(rawMessage)) {
        normalized.message = `Ollama model "${model}" was not found.`;
        return normalized;
    }
    if (/empty response/i.test(rawMessage)) {
        normalized.message = `Ollama model "${model}" returned an empty response.`;
        return normalized;
    }
    if (/unexpected token|json|invalid/i.test(rawMessage)) {
        normalized.message = `Ollama returned an invalid response format for model "${model}".`;
        return normalized;
    }

    normalized.message = `Ollama request failed for model "${model}".`;
    return normalized;
}

async function callOllama(prompt, systemMessage, options = {}) {
    const model = options.model || selectOllamaModel(systemMessage);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000); // 30s timeout (was 120s)

    try {
        const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                prompt: systemMessage ? `${systemMessage}\n\nTask: ${prompt}` : prompt,
                stream: false,
                options: {
                    temperature: options.temperature ?? 0.2,
                    num_predict: options.maxTokens ?? 4096,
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
        const text = data.response?.trim();
        if (!text) throw new Error('Ollama returned empty response');
        console.log(`📡 Ollama Response received (${text.length} chars, model: ${model})`);
        ollamaAvailable = true;
        ollamaCheckedAt = Date.now();
        return text;
    } catch (err) {
        // Mark Ollama as down so we skip it on next request 
        ollamaAvailable = false;
        ollamaCheckedAt = Date.now();
        throw normalizeOllamaError(err, model);
    } finally {
        clearTimeout(timeout);
    }
}

async function callGemini(model, prompt, systemMessage) {
    const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: `${systemMessage}\n\nTask: ${prompt}` }] }],
    });
    const response = await result.response;
    const text = response.text();
    if (!text) throw new Error("Gemini returned an empty response.");
    return text;
}

async function askAI(prompt, systemMessage = "You are a professional technical career coach.") {
    console.log(`🤖 AI Request (Provider: ${PROVIDER})`);

    // Determine provider order based on AI_PROVIDER setting
    const tryOllamaFirst = PROVIDER === 'ollama';

    // === ATTEMPT 1: Primary provider ===
    if (tryOllamaFirst) {
        // Ollama first — but only if health check passes
        const ollamaUp = await checkOllamaAvailability();
        if (ollamaUp) {
            try {
                return await callOllama(prompt, systemMessage);
            } catch (ollamaErr) {
                console.warn(`⚠️ Ollama failed: ${ollamaErr.message}. Falling back to Gemini...`);
            }
        } else {
            console.log('⏭️ Skipping Ollama (cached as unavailable), using Gemini...');
        }
    }

    // === ATTEMPT 2: Gemini (cloud) ===
    const key = process.env.GEMINI_API_KEY;
    if (!geminiModel && key) {
        const genAI = new GoogleGenerativeAI(key.trim());
        geminiModel = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
        geminiFallbackModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    }

    const maxRetries = 2;
    for (let i = 0; i < maxRetries; i++) {
        try {
            if (geminiModel) {
                try {
                    const text = await callGemini(geminiModel, prompt, systemMessage);
                    console.log(`📡 Gemini response (${text.length} chars)`);
                    return text;
                } catch (primaryError) {
                    console.warn(`⚠️ Gemini primary error: ${primaryError.message}`);
                    if ((primaryError.status === 429 || primaryError.message?.includes('429')) && geminiFallbackModel) {
                        console.log('🔄 Retrying with Gemini fallback model...');
                        const text = await callGemini(geminiFallbackModel, prompt, systemMessage);
                        return text;
                    }
                    throw primaryError;
                }
            }
            if (openai) {
                const completion = await openai.chat.completions.create({
                    messages: [{ role: "system", content: systemMessage }, { role: "user", content: prompt }],
                    model: "gpt-4-turbo-preview", temperature: 0,
                });
                return completion.choices[0].message.content;
            }
            throw new Error('No AI provider configured.');
        } catch (error) {
            console.error(`❌ AI Attempt ${i + 1} failed:`, error.message);
            if (error.status === 429) await new Promise(r => setTimeout(r, (i + 1) * 2000));
            else await new Promise(r => setTimeout(r, 1000));
        }
    }

    // === ATTEMPT 3: Ollama as last resort (if not tried first) ===
    if (!tryOllamaFirst) {
        const ollamaUp = await checkOllamaAvailability();
        if (ollamaUp) {
            try {
                return await callOllama(prompt, systemMessage);
            } catch (ollamaErr) {
                console.warn(`⚠️ Ollama last-resort failed: ${ollamaErr.message}`);
            }
        }
    }

    const serviceError = new Error('AI service is unavailable. Please verify Ollama or Gemini configuration.');
    serviceError.code = 'OLLAMA_UNAVAILABLE';
    throw serviceError;
}

// ========== LOCAL FALLBACK ENGINE ==========

const SKILL_SYNONYMS = {
    'js': 'JavaScript', 'javascript': 'JavaScript', 'ecmascript': 'JavaScript',
    'ts': 'TypeScript', 'typescript': 'TypeScript',
    'ai': 'Artificial Intelligence', 'artificial intelligence': 'Artificial Intelligence',
    'ux': 'User Experience', 'user experience': 'User Experience',
    'react': 'React', 'reactjs': 'React', 'react.js': 'React',
    'vue': 'Vue.js', 'vuejs': 'Vue.js', 'vue.js': 'Vue.js',
    'angular': 'Angular', 'angularjs': 'Angular',
    'node': 'Node.js', 'nodejs': 'Node.js', 'node.js': 'Node.js',
    'python': 'Python', 'py': 'Python',
    'html': 'HTML', 'html5': 'HTML',
    'css': 'CSS', 'css3': 'CSS', 'scss': 'CSS', 'sass': 'CSS',
    'sql': 'SQL', 'mysql': 'SQL', 'postgresql': 'PostgreSQL', 'postgres': 'PostgreSQL',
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
    'tailwind': 'Tailwind CSS', 'tailwindcss': 'Tailwind CSS',
    'next': 'Next.js', 'nextjs': 'Next.js', 'next.js': 'Next.js',
    'ci/cd': 'CI/CD', 'cicd': 'CI/CD', 'jenkins': 'CI/CD',
    'testing': 'Testing', 'jest': 'Testing', 'cypress': 'Testing',
    'responsive': 'Responsive Design', 'responsive design': 'Responsive Design',
    'linux': 'Linux', 'ubuntu': 'Linux',
    'redis': 'Redis', 'firebase': 'Firebase',
    'express': 'Express', 'expressjs': 'Express',
};

function extractSkillsLocal(text) {
    const skills = new Set();
    const lower = text.toLowerCase();
    Object.keys(SKILL_SYNONYMS).forEach(key => {
        const regex = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (regex.test(lower)) skills.add(SKILL_SYNONYMS[key]);
    });
    return Array.from(skills);
}

function extractExperiencesLocal(text) {
    const experiences = [];
    const lines = text.split('\n');
    let currentExp = null;
    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;
        if (/(?:intern|developer|engineer|analyst|designer|manager|lead)/i.test(trimmed) && trimmed.length > 10 && trimmed.length < 200) {
            if (currentExp) experiences.push(currentExp);
            currentExp = { title: trimmed.substring(0, 100), company: '', duration: '', details: [] };
        }
        if (currentExp && (trimmed.startsWith('-') || trimmed.startsWith('•') || trimmed.startsWith('*'))) {
            currentExp.details.push(trimmed.replace(/^[-•*]\s*/, ''));
        }
    });
    if (currentExp) experiences.push(currentExp);
    return experiences.slice(0, 5);
}

function extractProjectsLocal(text) {
    const projects = [];
    const lines = text.split('\n');
    let inProjects = false, currentProj = null;
    lines.forEach(line => {
        const trimmed = line.trim();
        if (/projects?\b/i.test(trimmed) && trimmed.length < 50) { inProjects = true; return; }
        if (inProjects && trimmed.length > 5 && !trimmed.startsWith('-') && !trimmed.startsWith('•')) {
            if (currentProj) projects.push(currentProj);
            currentProj = { name: trimmed.substring(0, 80), description: '', technologies: [] };
        }
        if (currentProj && (trimmed.startsWith('-') || trimmed.startsWith('•'))) {
            currentProj.description += trimmed.replace(/^[-•*]\s*/, '') + '. ';
        }
    });
    if (currentProj) projects.push(currentProj);
    return projects.slice(0, 6);
}

function extractEducationLocal(text) {
    const education = [];
    text.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (/(?:bachelor|master|phd|degree|university|college|diploma|B\.?S|M\.?S|B\.?A|M\.?A)/i.test(trimmed) && trimmed.length > 10) {
            education.push(trimmed.substring(0, 150));
        }
    });
    return [...new Set(education)].slice(0, 3);
}

function normalizeSkillName(skill) {
    const trimmed = String(skill || '').trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    if (SKILL_SYNONYMS[lower]) return SKILL_SYNONYMS[lower];
    return trimmed
        .split(/\s+/)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join(' ');
}

function normalizeSkillList(skills = []) {
    return [...new Set(skills.map(normalizeSkillName).filter(Boolean))];
}

export function isLowSignalCvText(text) {
    const signal = getTextSignal(text);
    return signal.charCount < 140 || signal.alphaTokenCount < 30 || signal.uniqueTokenCount < 18;
}

export function isEffectivelyEmptyCvText(text) {
    const signal = getTextSignal(text);
    const normalized = signal.normalized;
    const hasCvSections = CV_SECTION_TEST_REGEX.test(normalized);
    const hasContactInfo = EMAIL_REGEX.test(normalized) || PHONE_REGEX.test(normalized);
    const hasBulletLikeContent = BULLET_REGEX.test(normalized);

    return signal.charCount < 25 || (
        signal.alphaTokenCount < 10 &&
        signal.uniqueTokenCount < 6 &&
        !hasCvSections &&
        !hasContactInfo &&
        !hasBulletLikeContent
    );
}

function calculateSkillMatch(skills, careerTrack) {
    const normalizedSkills = normalizeSkillList(skills);
    const coreSkills = normalizeSkillList(careerTrack.coreSkills || []);
    const optionalSkills = normalizeSkillList(careerTrack.optionalSkills || []);
    const matchedCore = coreSkills.filter((skill) => normalizedSkills.includes(skill));
    const matchedOptional = optionalSkills.filter((skill) => normalizedSkills.includes(skill));
    const missingCore = coreSkills.filter((skill) => !normalizedSkills.includes(skill));
    const coreCoverage = matchedCore.length / Math.max(coreSkills.length, 1);
    const optionalCoverage = matchedOptional.length / Math.max(optionalSkills.length, 1);

    let score = Math.round(coreCoverage * 85 + optionalCoverage * 15);
    if (!normalizedSkills.length || !matchedCore.length) {
        score = Math.min(score, 24);
    }

    return {
        normalizedSkills,
        coreSkills,
        optionalSkills,
        matchedCore,
        matchedOptional,
        missingCore,
        score,
    };
}

function calculateExperienceScore(experiences, projects, education) {
    return Math.min(100, Math.round(
        (Math.min(experiences.length, 4) / 4) * 45 +
        (Math.min(projects.length, 4) / 4) * 35 +
        (education.length > 0 ? 20 : 0)
    ));
}

function calculateCvQualityScore(text) {
    const signal = getTextSignal(text);
    const hasMetrics = /\d+%|\d+\+|\$\d+|\d+ users|\d+ team/i.test(text);
    const hasActionVerbs = /(?:developed|built|designed|managed|led|created|implemented|optimized|improved|launched|delivered|engineered|architected)/i.test(text);
    const sectionMatches = text.match(/\b(?:experience|education|skills|projects|summary|certifications|contact|profile)\b/gi) || [];
    const sectionCount = new Set(sectionMatches.map((section) => section.toLowerCase())).size;

    if (isEffectivelyEmptyCvText(text)) {
        return Math.min(8, Math.round(signal.alphaTokenCount / 4));
    }

    if (isLowSignalCvText(text)) {
        return Math.min(28, Math.round(
            Math.min(12, signal.alphaTokenCount / 12) +
            Math.min(8, sectionCount * 2) +
            (hasMetrics ? 4 : 0) +
            (hasActionVerbs ? 4 : 0)
        ));
    }

    return Math.min(100, Math.round(
        Math.min(35, signal.alphaTokenCount / 12) +
        Math.min(20, sectionCount * 4) +
        (hasMetrics ? 20 : 8) +
        (hasActionVerbs ? 15 : 5) +
        Math.min(10, signal.uniqueTokenCount / 12)
    ));
}

function calculateAtsScore({ skillMatchScore, cvQualityScore, experienceScore, lowSignal, emptyLike }) {
    if (emptyLike) {
        return Math.min(12, Math.round(cvQualityScore * 0.5 + experienceScore * 0.2 + skillMatchScore * 0.3));
    }

    if (lowSignal) {
        return Math.min(28, Math.round(skillMatchScore * 0.4 + cvQualityScore * 0.4 + experienceScore * 0.2));
    }

    if (skillMatchScore === 0) {
        return Math.min(29, Math.round(cvQualityScore * 0.45 + experienceScore * 0.25));
    }

    return Math.max(0, Math.min(100, Math.round(
        skillMatchScore * 0.55 +
        cvQualityScore * 0.25 +
        experienceScore * 0.2
    )));
}

export function scoreManualCvData(userData, careerTrack) {
    const skills = String(userData.skills || '')
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean);
    const experiences = (userData.experience || []).filter((exp) =>
        [exp.company, exp.title, exp.description, exp.duration].some((value) => String(value || '').trim())
    );
    const projects = (userData.projects || []).filter((project) =>
        [project.name, project.description, project.tech].some((value) => String(value || '').trim())
    );
    const education = (userData.education || []).filter((edu) =>
        [edu.school, edu.degree, edu.year].some((value) => String(value || '').trim())
    );
    const qualityText = [
        userData.name || '',
        userData.email || '',
        userData.phone || '',
        userData.location || '',
        skills.join(' '),
        ...education.map((edu) => `${edu.degree || ''} ${edu.school || ''} ${edu.year || ''}`),
        ...experiences.map((exp) => `${exp.title || ''} ${exp.company || ''} ${exp.duration || ''} ${exp.description || ''}`),
        ...projects.map((project) => `${project.name || ''} ${project.tech || ''} ${project.description || ''}`),
        userData.certifications || '',
    ].join('\n');

    const match = calculateSkillMatch(skills, careerTrack);
    const experienceScore = calculateExperienceScore(experiences, projects, education);
    const cvQualityScore = calculateCvQualityScore(qualityText);
    const emptyLike = isEffectivelyEmptyCvText(qualityText);
    const lowSignal = !emptyLike && isLowSignalCvText(qualityText);

    return {
        skills: normalizeSkillList(skills),
        matchedCore: match.matchedCore,
        matchedOptional: match.matchedOptional,
        missingCore: match.missingCore,
        skillMatchScore: match.score,
        experienceScore,
        cvQualityScore,
        atsScore: calculateAtsScore({
            skillMatchScore: match.score,
            cvQualityScore,
            experienceScore,
            lowSignal,
            emptyLike,
        }),
    };
}

export function runLocalAnalysis(text, careerTrack) {
    console.log('⚡ Running local fallback analysis...');
    const skills = extractSkillsLocal(text);
    const experiences = extractExperiencesLocal(text);
    const projects = extractProjectsLocal(text);
    const education = extractEducationLocal(text);

    const match = calculateSkillMatch(skills, careerTrack);
    const skillMatchScore = match.score;
    const experienceScore = calculateExperienceScore(experiences, projects, education);
    const cvQualityScore = calculateCvQualityScore(text);
    const emptyLike = isEffectivelyEmptyCvText(text);
    const lowSignal = !emptyLike && isLowSignalCvText(text);
    const atsScore = calculateAtsScore({ skillMatchScore, cvQualityScore, experienceScore, lowSignal, emptyLike });
    let careerReadiness = Math.round(skillMatchScore * 0.5 + experienceScore * 0.25 + cvQualityScore * 0.25);
    let marketComp = Math.round(careerReadiness * 0.6 + (match.matchedOptional.length / Math.max(match.optionalSkills.length, 1)) * 25);

    if (emptyLike) {
        careerReadiness = Math.min(careerReadiness, 12);
        marketComp = Math.min(marketComp, 10);
    } else if (lowSignal && !match.matchedCore.length) {
        careerReadiness = Math.min(careerReadiness, 28);
        marketComp = Math.min(marketComp, 24);
    }

    const summaryText = careerReadiness >= 80
        ? `Excellent profile for ${careerTrack.title}. Strong alignment with industry requirements and a competitive skill set.`
        : careerReadiness >= 60
            ? `Good foundation for ${careerTrack.title}. Several key skills are in place, but there are gaps to address with targeted learning.`
            : careerReadiness >= 40
                ? `Developing profile for ${careerTrack.title}. Some relevant skills exist, but critical gaps need attention.`
                : `Early-stage profile for ${careerTrack.title}. Focus on building core competencies through courses and projects.`;

    const strengths = [];
    if (match.matchedCore.length > 0) strengths.push(`Strong foundation in core skills: ${match.matchedCore.join(', ')}`);
    if (match.matchedOptional.length > 0) strengths.push(`Competitive edge with: ${match.matchedOptional.join(', ')}`);
    if (experiences.length > 0) strengths.push(`Practical experience through ${experiences.length} role(s)`);
    if (projects.length > 0) strengths.push(`Hands-on project experience (${projects.length} projects)`);
    if (strengths.length === 0) strengths.push('Motivated to learn and grow in your chosen career path');

    const weaknesses = [];
    if (match.missingCore.length > 0) weaknesses.push(`Missing critical skills: ${match.missingCore.slice(0, 4).join(', ')}`);
    if (experiences.length < 2) weaknesses.push('Limited professional experience documented');
    if (projects.length < 3) weaknesses.push('Could benefit from more portfolio projects');
    if (cvQualityScore < 60) weaknesses.push('CV structure and content could be improved');
    if (lowSignal || emptyLike) weaknesses.push('Uploaded CV appears too sparse or low-quality for a reliable ATS analysis');

    const recommendations = [];
    if (match.missingCore.length > 0) recommendations.push(`Prioritize learning: ${match.missingCore.slice(0, 3).join(', ')}`);
    recommendations.push('Add quantifiable metrics to your experience descriptions');
    recommendations.push('Build 2-3 portfolio projects showcasing technical abilities');
    recommendations.push('Use strong action verbs and industry keywords');

    return {
        extractedData: { skills, experiences, projects, education },
        scores: { careerReadiness, skillMatch: skillMatchScore, experience: experienceScore, cvQuality: cvQualityScore, marketCompetitiveness: marketComp, ats: atsScore },
        analysis: { summary: summaryText, strengths, weaknesses, recommendations },
        skillGaps: {
            critical: match.missingCore.map(skill => ({ skill, severity: 'critical', impact: Math.round(85 + Math.random() * 15), description: `${skill} is a core requirement for ${careerTrack.title}.` })),
            improvement: match.matchedCore.filter(() => Math.random() > 0.5).map(skill => ({ skill, severity: 'improvement', impact: Math.round(50 + Math.random() * 30), description: `Deepening ${skill} expertise would strengthen your profile.` })),
            competitive: match.matchedOptional.map(skill => ({ skill, severity: 'advantage', impact: Math.round(60 + Math.random() * 25), description: `${skill} gives you a competitive edge.` })),
        },
        isAiGenerated: false,
    };
}

function runLocalEnhance(cvData, careerTrack) {
    console.log('⚡ Running local fallback enhancement...');
    const skills = normalizeSkillList(cvData.skills || []);
    const coreSkills = normalizeSkillList(careerTrack.coreSkills || []);
    const baseline = scoreManualCvData({
        name: cvData.name || '',
        email: cvData.contact?.email || '',
        phone: cvData.contact?.phone || '',
        location: cvData.contact?.location || '',
        skills: skills.join(', '),
        experience: cvData.experiences || [],
        projects: cvData.projects || [],
        education: (cvData.education || []).map((item) => ({ school: item, degree: item, year: '' })),
        certifications: (cvData.certifications || []).join(', '),
    }, careerTrack);
    return {
        summary: `Results-driven ${careerTrack.title} with expertise in ${skills.slice(0, 4).join(', ')}. Proven ability to deliver high-quality solutions through impactful projects. Seeking to leverage technical skills and passion for technology to drive innovation.`,
        skills: {
            core: skills.filter(s => coreSkills.includes(s)),
            additional: skills.filter(s => !coreSkills.includes(s)),
            suggested: coreSkills.filter(s => !skills.includes(s)).slice(0, 3),
        },
        experiences: (cvData.experiences || []).map(exp => ({
            ...exp, enhanced: exp.title,
            details: (exp.details || []).map(d => {
                let t = d.charAt(0).toUpperCase() + d.slice(1);
                if (!/\d/.test(t)) t += ', resulting in measurable improvements';
                return t;
            }),
        })),
        projects: (cvData.projects || []).map(proj => ({
            ...proj, enhanced: proj.name,
            description: proj.description
                ? `${proj.description} Leveraged ${skills.slice(0, 2).join(' and ')} to deliver a scalable solution.`
                : `Built using ${skills.slice(0, 3).join(', ')}. Focused on performance and UX.`,
        })),
        education: cvData.education || [],
        improvements: [
            'Added professional summary with strategic keywords',
            'Restructured skills section for ATS optimization',
            'Enhanced experience descriptions with action verbs and metrics',
            'Improved project descriptions with technical depth',
            'Added strategic keywords for target role',
            'Optimized formatting for ATS compatibility',
        ],
        atsScore: Math.min(99, Math.max(baseline.atsScore + 8, 65)),
        keywords: [...coreSkills.slice(0, 5), 'problem-solving', 'team collaboration', 'agile methodology'],
    };
}

function normalizeInputText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

// Split user-supplied descriptions into bullets ONLY on newlines and explicit
// bullet markers. Never split on hyphens — that destroys compound words like
// "250-hour", "hands-on", "real-time", "co-founded".
function splitIntoMeaningfulBullets(value) {
    return String(value || '')
        .split(/\n|•|·|‣|◦/)
        .map((part) => normalizeInputText(part.replace(/^[\s\-*]+/, '')))
        .filter(Boolean);
}

// Pass-through: keep the user's wording. The previous version forced a leading
// "Delivered" / "Designed" verb onto every bullet that didn't already start
// with one of a small whitelist, AND lowercased the first letter — which
// produced garbage like "Delivered completed an intensive 250.". We trust the
// user's writing and only add a trailing period if missing.
function enforceActionVerb(detail /* , context */) {
    const cleaned = normalizeInputText(detail);
    if (!cleaned) return '';
    return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function buildSummaryFromSource(source, careerTrack) {
    const providedSummary = normalizeInputText(source.summary);
    if (providedSummary) return providedSummary;

    const titles = (source.experience || source.experiences || [])
        .map((item) => normalizeInputText(item.title))
        .filter(Boolean);
    const skills = normalizeSkillList(source.skills || []).slice(0, 5);
    const projectNames = (source.projects || []).map((item) => normalizeInputText(item.name)).filter(Boolean);
    const parts = [];

    if (titles.length) {
        parts.push(`${titles[0]} with hands-on experience across ${skills.slice(0, 3).join(', ') || careerTrack.title}.`);
    }
    if (!titles.length && skills.length) {
        parts.push(`Candidate focused on ${careerTrack.title} work using ${skills.join(', ')}.`);
    }
    if (projectNames.length) {
        parts.push(`Built practical work through ${projectNames.slice(0, 2).join(' and ')}.`);
    }
    if (!parts.length) {
        return '';
    }

    return parts.join(' ');
}

function createStructuredCvFromUserData(userData, careerTrack) {
    const skills = normalizeSkillList(
        String(userData.skills || '')
            .split(',')
            .map((skill) => skill.trim())
            .filter(Boolean)
    );
    const experiences = (userData.experience || [])
        .map((experience) => {
            const title = normalizeInputText(experience.title);
            const company = normalizeInputText(experience.company);
            const duration = normalizeInputText(experience.duration);
            const details = splitIntoMeaningfulBullets(experience.description).map((detail) => enforceActionVerb(detail, `${title} ${company}`));
            if (!title && !company && !duration && !details.length) return null;
            return { title, company, duration, details, enhanced: normalizeInputText(experience.description) };
        })
        .filter(Boolean);
    const projects = (userData.projects || [])
        .map((project) => {
            const name = normalizeInputText(project.name);
            const details = [
                ...splitIntoMeaningfulBullets(project.description),
                ...splitIntoMeaningfulBullets(project.tech).map((detail) => `Used ${detail}`),
            ].map((detail) => enforceActionVerb(detail, name));
            if (!name && !details.length) return null;
            return { name, details, enhanced: normalizeInputText(project.description), description: normalizeInputText(project.description) };
        })
        .filter(Boolean);
    const education = (userData.education || [])
        .map((educationItem) => [educationItem.degree, educationItem.school, educationItem.year].map(normalizeInputText).filter(Boolean).join(' — '))
        .filter(Boolean);
    const certifications = String(userData.certifications || '')
        .split(',')
        .map((certification) => normalizeInputText(certification))
        .filter(Boolean);

    const score = scoreManualCvData({
        ...userData,
        skills: skills.join(', '),
        experience: userData.experience || [],
        projects: userData.projects || [],
        education: userData.education || [],
        certifications: certifications.join(', '),
    }, careerTrack);

    return {
        summary: buildSummaryFromSource({ ...userData, skills }, careerTrack),
        contact: {
            email: normalizeInputText(userData.email),
            phone: normalizeInputText(userData.phone),
            location: normalizeInputText(userData.location),
            linkedin: normalizeInputText(userData.linkedin),
        },
        skills: {
            core: skills,
            additional: [],
            suggested: [],
        },
        experiences,
        projects,
        education,
        certifications,
        atsScore: score.atsScore,
        improvements: [],
        keywords: [...score.matchedCore, ...score.matchedOptional],
    };
}

function createStructuredCvFromExtractedData(cvData, careerTrack) {
    const skills = normalizeSkillList(cvData.skills || []);
    const experiences = (cvData.experiences || [])
        .map((experience) => {
            const title = normalizeInputText(experience.title);
            const company = normalizeInputText(experience.company);
            const duration = normalizeInputText(experience.duration);
            const details = (experience.details || []).map((detail) => enforceActionVerb(detail, `${title} ${company}`)).filter(Boolean);
            if (!title && !company && !duration && !details.length) return null;
            return { title, company, duration, details, enhanced: normalizeInputText(experience.original || experience.enhanced) };
        })
        .filter(Boolean);
    const projects = (cvData.projects || [])
        .map((project) => {
            const name = normalizeInputText(project.name);
            const details = (project.details || splitIntoMeaningfulBullets(project.description || project.enhanced)).map((detail) => enforceActionVerb(detail, name)).filter(Boolean);
            if (!name && !details.length) return null;
            return { name, details, enhanced: normalizeInputText(project.enhanced), description: normalizeInputText(project.description) };
        })
        .filter(Boolean);
    const education = (cvData.education || []).map((item) => normalizeInputText(item)).filter(Boolean);
    const certifications = (cvData.certifications || []).map((item) => normalizeInputText(item)).filter(Boolean);

    const score = scoreManualCvData({
        name: cvData.name || '',
        email: cvData.contact?.email || '',
        phone: cvData.contact?.phone || '',
        location: cvData.contact?.location || '',
        skills: skills.join(', '),
        experience: experiences.map((item) => ({ company: item.company, title: item.title, duration: item.duration, description: item.details.join(' ') })),
        projects: projects.map((item) => ({ name: item.name, description: item.details.join(' '), tech: '' })),
        education: education.map((item) => ({ school: item, degree: item, year: '' })),
        certifications: certifications.join(', '),
        summary: cvData.summary || '',
    }, careerTrack);

    return {
        summary: buildSummaryFromSource({ ...cvData, experiences, projects, skills }, careerTrack),
        contact: {
            email: normalizeInputText(cvData.contact?.email || cvData.email),
            phone: normalizeInputText(cvData.contact?.phone),
            location: normalizeInputText(cvData.contact?.location),
            linkedin: normalizeInputText(cvData.contact?.linkedin),
        },
        skills: {
            core: skills,
            additional: [],
            suggested: [],
        },
        experiences,
        projects,
        education,
        certifications,
        atsScore: score.atsScore,
        improvements: [],
        keywords: [...score.matchedCore, ...score.matchedOptional],
    };
}

function runLocalChat(message, userContext) {
    const lower = message.toLowerCase();
    const track = userContext.selectedCareerTrack?.title || 'your target role';
    const skills = (userContext.extractedData?.skills || []);
    const scores = userContext.scores;
    const hasAnalysis = !!scores;

    // --- Greetings ---
    if (/^(hi|hello|hey|good morning|good evening|sup|what's up|howdy)\b/i.test(lower)) {
        const greeting = hasAnalysis
            ? `Hey! 👋 I'm your AI Career Advisor. Your current career readiness is **${scores.careerReadiness}%** for ${track}.\n\nI can help with:\n• 📊 Score breakdown & improvement tips\n• 🎯 Skill gap analysis\n• 📝 CV enhancement advice\n• 🛤️ Career path guidance\n• 💼 Interview prep\n• 📜 Certification recommendations\n\nWhat would you like to explore?`
            : `Hey! 👋 I'm your AI Career Advisor. Upload your CV first and I'll give you a full career readiness analysis!\n\nIn the meantime, I can help with:\n• 📝 General CV writing tips\n• 🎯 Career path guidance\n• 💼 Interview preparation\n• 📚 Learning resources\n\nWhat's on your mind?`;
        return greeting;
    }

    // --- Scores & Readiness ---
    if (/score|readiness|how am i doing|my progress|rating|assessment/i.test(lower)) {
        if (hasAnalysis) {
            const lowest = Object.entries(scores).reduce((a, b) => a[1] < b[1] ? a : b);
            const highest = Object.entries(scores).reduce((a, b) => a[1] > b[1] ? a : b);
            const labels = { careerReadiness: 'Career Readiness', skillMatch: 'Skill Match', experience: 'Experience', cvQuality: 'CV Quality', marketCompetitiveness: 'Market Competitiveness' };
            return `📊 **Your Career Readiness: ${scores.careerReadiness}%**\n\n**Full Breakdown:**\n• Skill Match: ${scores.skillMatch}%\n• Experience: ${scores.experience}%\n• CV Quality: ${scores.cvQuality}%\n• Market Competitiveness: ${scores.marketCompetitiveness}%\n\n**💪 Strongest:** ${labels[highest[0]]} (${highest[1]}%)\n**⚠️ Needs Work:** ${labels[lowest[0]]} (${lowest[1]}%)\n\n**Quick wins to improve:**\n1. Focus on boosting your ${labels[lowest[0]]} score\n2. Add more quantifiable achievements to your CV\n3. Check the Skill Roadmap for your next learning steps\n\nWant me to dive deeper into any specific score?`;
        }
        return '📋 Upload your CV first so I can calculate your career readiness score! Go to **CV Analysis** in the sidebar to get started.';
    }

    // --- Skills, Gaps, Learning ---
    if (/skill|gap|learn|study|course|what should i learn|missing|weakness/i.test(lower)) {
        if (hasAnalysis && skills.length > 0) {
            const trackSkills = userContext.selectedCareerTrack?.coreSkills || [];
            const matched = skills.filter(s => trackSkills.includes(s));
            const missing = trackSkills.filter(s => !skills.includes(s));
            return `🎯 **Skill Analysis for ${track}:**\n\n**✅ Skills You Have (${matched.length}):**\n${matched.length > 0 ? matched.map(s => `• ${s}`).join('\n') : '• None detected yet'}\n\n**❌ Skills You Need (${missing.length}):**\n${missing.length > 0 ? missing.slice(0, 6).map(s => `• ${s}`).join('\n') : '• You have all core skills! 🎉'}\n\n**📚 Recommended Learning Order:**\n${missing.slice(0, 3).map((s, i) => `${i + 1}. **${s}** — High impact for ${track}`).join('\n')}\n\nCheck the **Skill Roadmap** page for an interactive learning path, or **Learning Paths** for course recommendations!`;
        }
        return `📚 **General Learning Advice for ${track}:**\n\n1. Start with core fundamentals\n2. Build portfolio projects as you learn\n3. Practice with real-world scenarios\n4. Get certifications for credibility\n5. Contribute to open-source projects\n\nUpload your CV for **personalized** skill gap analysis!`;
    }

    // --- CV advice ---
    if (/cv|resume|improve my cv|write|format|ats|application/i.test(lower)) {
        const tips = hasAnalysis
            ? `📝 **CV Improvement Tips** (Current CV Quality: **${scores.cvQuality}%**)\n\n**Immediate Fixes:**\n1. **Add metrics** — "Increased performance by 40%" beats "Improved performance"\n2. **Action verbs** — Start bullets with: Developed, Architected, Optimized, Led\n3. **ATS keywords** — Include: ${(userContext.selectedCareerTrack?.coreSkills || []).slice(0, 5).join(', ')}\n4. **Tailor the summary** — Mention "${track}" explicitly\n5. **Consistent formatting** — Use a single, clean font\n\n**Advanced Tips:**\n• Add a **Technical Skills** section at the top\n• Include **GitHub/portfolio** links\n• Quantify project scale (users, data size, team size)\n• Keep it to **1-2 pages max**\n\n💡 Try the **CV Enhancement** feature for an AI-rewritten version, then export it as PDF from **CV Export**!`
            : `📝 **Top CV Writing Tips:**\n\n1. **Use action verbs** — "Developed," "Led," "Optimized"\n2. **Add metrics** — "improved by 30%", "reduced load time by 2s"\n3. **ATS keywords** — Match job description terms exactly\n4. **Strong summary** — 2-3 sentences about your value proposition\n5. **Clean format** — Consistent headers, bullet points, margins\n6. **One page** for under 3 years experience, two if more\n7. **Projects section** — Show what you've built with links\n\nUpload your CV for a **personalized improvement plan**!`;
        return tips;
    }

    // --- Interview prep ---
    if (/interview|prepare|question|behavioral|technical interview|whiteboard/i.test(lower)) {
        return `💼 **Interview Preparation for ${track}:**\n\n**Technical Interview Tips:**\n1. Practice coding problems on LeetCode/HackerRank\n2. Review data structures: arrays, trees, graphs, hash maps\n3. Study system design basics (even for junior roles)\n4. Prepare to explain your projects in depth\n5. Know the STAR method for behavioral questions\n\n**Common Questions to Prepare:**\n• "Tell me about yourself" — 60-second pitch\n• "Walk me through a challenging project"\n• "How do you handle disagreements?"\n• "What's your biggest weakness?"\n• Technical: "Explain [technology you listed on CV]"\n\n**Mock Interview Checklist:**\n- [ ] Research the company thoroughly\n- [ ] Prepare 3-5 questions to ask them\n- [ ] Practice whiteboard/screen sharing\n- [ ] Test your setup for virtual interviews\n- [ ] Prepare your portfolio walkthrough\n\n🎯 Want tips for a specific type of interview?`;
    }

    // --- Portfolio / Projects ---
    if (/portfolio|project|build|github|showcase|side project/i.test(lower)) {
        return `🚀 **Portfolio & Project Advice for ${track}:**\n\n**Must-Have Projects:**\n1. **Personal Website** — Shows design sense & deployment skills\n2. **Full-Stack App** — CRUD operations, auth, database\n3. **API Integration** — Working with external services\n4. **Open Source Contribution** — Shows collaboration skills\n\n**Making Projects Stand Out:**\n• Deploy live (Vercel, Netlify, Railway)\n• Write clear README with screenshots\n• Include tech stack, challenges, and learnings\n• Add tests — even basic ones impress recruiters\n• Show progressive complexity\n\n**GitHub Best Practices:**\n• Pin your best 6 repos\n• Use descriptive commit messages\n• Add contribution graph activity\n• Include a professional bio\n\n💡 Each quality project can boost your experience score by 5-10%!`;
    }

    // --- Salary & Career ---
    if (/salary|pay|compensation|negotiate|offer|money|income/i.test(lower)) {
        return `💰 **Salary & Negotiation Tips for ${track}:**\n\n**Research First:**\n• Check Glassdoor, Levels.fyi, Payscale for market rates\n• Filter by location, experience level, and company size\n• Know the range BEFORE the interview\n\n**Negotiation Strategies:**\n1. **Never give a number first** — Let them make the offer\n2. **Consider total comp** — Base + bonus + equity + benefits\n3. **Counter with data** — "Based on market data, I was expecting..."\n4. **Practice your pitch** — Be confident but respectful\n5. **Get it in writing** — Always request a formal offer letter\n\n**Boosting Your Value:**\n• Certifications add 10-15% average salary premium\n• Portfolio projects demonstrate capability\n• Specialization in niche areas commands higher rates\n\n💡 Your career readiness score directly correlates with earning potential!`;
    }

    // --- Networking ---
    if (/network|linkedin|connect|community|meetup|mentor/i.test(lower)) {
        return `🤝 **Networking Tips:**\n\n**LinkedIn Optimization:**\n1. Professional headshot & banner\n2. Headline: "${track} | [Your Specialty]"\n3. Custom URL (linkedin.com/in/yourname)\n4. Detailed experience with keywords\n5. Get 3+ recommendations\n\n**Building Connections:**\n• Attend tech meetups and conferences\n• Join Discord/Slack communities for ${track}\n• Contribute to open-source projects\n• Write technical blog posts\n• Comment thoughtfully on industry posts\n\n**Finding Mentors:**\n• Reach out to senior professionals on LinkedIn\n• Join mentorship platforms (ADPList, MentorCruise)\n• Attend company-sponsored events\n\n💡 80% of jobs come through networking, not job boards!`;
    }

    // --- Certifications ---
    if (/certif|credential|aws cert|google cert|badge|accreditation/i.test(lower)) {
        return `📜 **Certification Recommendations for ${track}:**\n\n**High-Impact Certifications:**\n• **AWS Cloud Practitioner** — Great for any dev role\n• **Google Professional Certificates** — Strong brand recognition\n• **Meta Frontend/Backend Certificates** — Industry-recognized\n• **freeCodeCamp Certifications** — Free and respected\n\n**When to Get Certified:**\n1. After you have some hands-on experience\n2. When you want to validate specific skills\n3. Before a career transition\n4. When job listings specifically require them\n\n**Tips:**\n• Quality > Quantity — 2-3 relevant certs beat 10 random ones\n• Pair certs with projects that use those skills\n• Mention certs in your CV summary section\n\n💡 Each relevant certification can boost your market competitiveness by 5-8%!`;
    }

    // --- Career change / path ---
    if (/career path|switch|transition|change career|what career|which track|role/i.test(lower)) {
        return `🛤️ **Career Path Guidance:**\n\n**Current Track:** ${track}\n\n**Steps to Career Success:**\n1. **Foundation** — Master the core skills for your track\n2. **Build** — Create 3-5 quality portfolio projects\n3. **Validate** — Get relevant certifications\n4. **Network** — Connect with professionals in your field\n5. **Apply** — Target companies that match your experience level\n\n**Considering a Change?**\n• Your current skills may transfer — many overlap between tracks\n• Use the **Onboarding** flow to switch your career track\n• Re-analyze your CV for the new track to see updated scores\n\n**Popular Tracks in GradLink:**\n• 🎨 Frontend Developer\n• ⚙️ Backend Developer\n• 🔄 Full Stack Developer\n• 📊 Data Analyst\n• 🎨 UI/UX Designer\n• 🔧 DevOps Engineer\n\nWant me to compare your fitness for different tracks?`;
    }

    // --- Freelancing ---
    if (/freelan|remote|contract|self.employ|gig|upwork|fiverr/i.test(lower)) {
        return `💻 **Freelancing & Remote Work Tips:**\n\n**Getting Started:**\n1. Build a strong portfolio website\n2. Start on platforms: Upwork, Toptal, Fiverr\n3. Set competitive rates (research market rates first)\n4. Start with smaller projects to build reviews\n5. Specialize — niched freelancers earn more\n\n**Essential Skills:**\n• Client communication\n• Time management & self-discipline\n• Project scoping & estimation\n• Contract & payment management\n• Self-marketing\n\n**Remote Work Best Practices:**\n• Consistent daily routine\n• Dedicated workspace\n• Over-communicate with teams\n• Use async tools (Notion, Slack, Loom)\n\n💡 Tip: Keep freelance projects on your CV — they show initiative!`;
    }

    // --- Motivation / Feeling stuck ---
    if (/stuck|frustrated|overwhelm|motivat|burnout|tired|discouraged|anxiety|imposter/i.test(lower)) {
        return `💪 **You've Got This!**\n\nFeeling stuck is a **normal** part of the learning journey. Here's how to overcome it:\n\n**Immediate Actions:**\n1. Break your goal into tiny, achievable steps\n2. Focus on ONE skill at a time\n3. Celebrate small wins — every bit of progress counts\n4. Take a break if you need one — burnout helps nobody\n\n**Perspective Shift:**\n• Everyone started where you are\n• Imposter syndrome affects even senior developers\n• Comparing yourself to others' highlights isn't fair to yourself\n• Progress isn't always linear\n\n**Practical Tips:**\n• Set a 25-minute learning timer (Pomodoro technique)\n• Find a study buddy or accountability partner\n• Teach what you learn — it reinforces knowledge\n• Revisit your progress — you're further than you think\n\n${hasAnalysis ? `📊 You already have a **${scores.careerReadiness}%** career readiness score — that's real progress! Keep going! 🚀` : '📊 Upload your CV to see how far you\'ve already come!'}`;
    }

    // --- Thank you ---
    if (/thank|thanks|appreciate|helpful|great advice/i.test(lower)) {
        return `You're welcome! 😊 I'm always here to help.\n\n${hasAnalysis ? `**Quick Reminder:** Your career readiness is at **${scores.careerReadiness}%**. Keep pushing toward your goal as a ${track}!` : 'Upload your CV anytime for personalized career insights!'}\n\nFeel free to ask anything else! 🚀`;
    }

    // --- General Coding/Tech Questions ---
    if (/code|bug|error|html|css|javascript|python|react|node|database|api|algorithm/i.test(lower)) {
        return `💻 **Local Programming Assistant:**\n\nI detect you are asking a technical question. I am currently running in **Local Offline Mode**, so my coding knowledge is limited to high-level advice rather than generating exact code.\n\nHowever, some quick tips:\n1. If you have an error, carefully read the stack trace.\n2. Break the problem down into smaller chunks.\n3. Search Google/StackOverflow with the exact error message.\n4. Ensure your environment matches the expected configuration.\n\n*(For exact code reviews, please connect the AI API in the project settings!)*`;
    }

    // --- Math / Calculation ---
    if (/math|calculate|add|multiply|divide|subtract|\d+\s*[\+\-\*\/]\s*\d+/i.test(lower)) {
        return `🧮 **Local Math Assistant:**\n\nI am currently operating in **Local Offline Mode** and do not have a full mathematics engine enabled.\n\nHowever, I am great at calculating your career readiness! Upload your CV and I'll crunch the numbers on your skill match, experience, and market competitiveness scores.`;
    }

    // --- General Trivia / Unrecognized ---
    if (/who is|what is|tell me about|history|science|joke|funny/i.test(lower)) {
        return `🤖 **Local Offline AI:**\n\nThat sounds like an interesting question! However, I am currently running in **Local Rule-Based Mode** and my knowledge base is restricted specifically to **Career Development**, **CV Analysis**, and **Job Preparation**.\n\nPlease ask me about:\n• Your CV and Skill Gaps\n• Career paths and learning recommendations\n• Interview and portfolio tips\n• Salary negotiation and networking`;
    }

    // --- General/catch-all with context-aware response ---
    if (hasAnalysis) {
        return `🤖 **[Local Mode Active]**\n\nHere's what I know about you from your CV:\n\n📊 **Your Status:** ${scores.careerReadiness}% career readiness for ${track}\n🎯 **Skills Detected:** ${skills.slice(0, 5).join(', ') || 'Upload CV to detect'}\n\n**Since I'm in offline mode, I can only help with specific topics:**\n• "What's my score?" — Full breakdown\n• "What should I learn?" — Personalized skill gaps\n• "CV tips" — Improve your resume\n• "Interview prep" — Get ready for interviews\n• "Portfolio advice" — Build standout projects\n• "Salary tips" — Negotiation strategies\n\nTry asking about any of these topics! 💡`;
    }

    return `I'm GradLink AI! 🤖 I am currently running in **Local Offline Mode**.\n\n**Here is what I can help with offline:**\n• 📊 Score analysis & improvement\n• 🎯 Skill gap identification\n• 📝 CV writing tips\n• 🎓 Learning recommendations\n• 💼 Interview preparation\n\n**Get started:** Upload your CV in the **CV Analysis** section for personalized insights, then ask me about your career readiness! 💡`;
}

// ========== MAIN EXPORTED FUNCTIONS ==========

export async function runFullAnalysis(text, careerTrack) {
    const systemMessage = `You are the world's most advanced AI Technical Recruiter. Respond ONLY with valid JSON.`;

    const prompt = `
    Analyze this CV for a "${careerTrack.title}" position. 
    Target Core Skills: ${(careerTrack.coreSkills || []).join(', ')}.
    
    CRITICAL: Your response must be strictly valid JSON without any markdown code blocks or explanations.
    
    Structure:
    {
        "extractedData": {
            "skills": ["Skill 1", "Skill 2"],
            "experiences": [{"title": "Title", "company": "Company", "duration": "Dates", "details": ["Point 1"]}],
            "projects": [{"name": "Name", "description": "Desc", "technologies": ["Tech 1"]}],
            "education": ["Degree from School"]
        },
        "scores": {
            "careerReadiness": 0-100,
            "skillMatch": 0-100,
            "experience": 0-100,
            "cvQuality": 0-100,
            "marketCompetitiveness": 0-100
        },
        "analysis": {
            "summary": "Detailed 2-3 sentence professional summary",
            "strengths": ["Clear strength 1", "Strength 2"],
            "weaknesses": ["Specific weakness 1", "Weakness 2"],
            "recommendations": ["Actionable specific tip 1", "Tip 2"]
        },
        "skillGaps": {
            "critical": [{"skill": "Skill Name", "severity": "critical", "impact": 90, "description": "Why it's critical"}],
            "improvement": [],
            "competitive": []
        }
    }

    CV Text:
    ${text.substring(0, 5000)}
    `;

    try {
        const responseText = await askAI(prompt, systemMessage);
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const result = JSON.parse(cleanJson);
        result.learningPaths = generateLearningPaths(result.skillGaps);
        result.isAiGenerated = true;
        return result;
    } catch (error) {
        console.warn("⚠️ AI Analysis failed, using local fallback:", error.message);
        const localResult = runLocalAnalysis(text, careerTrack);
        localResult.learningPaths = generateLearningPaths(localResult.skillGaps);
        return localResult;
    }
}

export async function enhanceCV(cvData, careerTrack, isPremium = false) {
    return createStructuredCvFromExtractedData(cvData, careerTrack);
}

export async function generateCVFromData(userData, careerTrack) {
    return createStructuredCvFromUserData(userData, careerTrack);
}

export async function generateChatResponse(message, userContext, history = []) {
    const systemMessage = `You are the GradLink AI Career Advisor.
    User Context:
    - Name: ${userContext.name || 'User'}
    - Current Level: ${userContext.level || 'Beginner'}
    - XP: ${userContext.xp || 0}
    - Career Track: ${userContext.selectedCareerTrack?.title || 'Not selected'}
    - Skills: ${userContext.skills?.join(', ') || 'None identified'}
    - Skill Gaps: ${userContext.skillGaps?.missing?.join(', ') || 'None identified'}

    Your goal is to be a friendly, encouraging, and professional technical career coach.
    Provide concise, actionable advice. Use markdown for formatting.
    Treat the user's saved career track as the source of truth. Do not reclassify them into a different career track unless they explicitly ask to change it.
    
    NAVIGATION & GUIDANCE:
    You can help the user navigate the platform by using special navigation links. 
    Format: [Label](nav:/path)
    Available Paths:
    - Dashboard Overview: /dashboard
    - CV Analysis: /dashboard/cv-analysis
    - Skill Gaps: /dashboard/skill-gaps
    - Skill Roadmap: /dashboard/roadmap
    - Learning Paths: /dashboard/learning
    - CV Enhancement: /dashboard/cv-enhance
    - CV Export: /dashboard/cv-export
    - Growth Tracking: /dashboard/growth
    - Job Board: /dashboard/jobs
    - Settings: /dashboard/settings

    Example: "You can check your progress in the [Growth Tracking](nav:/dashboard/growth) section."
    
    If the user asks "where can I...", "how do I...", or "show me...", always provide the relevant navigation link.
    If the user is new, suggest they start with [CV Analysis](nav:/dashboard/cv-analysis).
    Always encourage them to complete learning paths to close their skill gaps.
    
    IMPORTANT CRITICAL RULE: DO NOT output JSON formatting. DO NOT wrap your response in a JSON object like {"response": "..."}. You must output ONLY the raw, conversational response directly in markdown format.`;

    const prompt = `User says: "${message}"

Provide a helpful response based on their context and history.`;

    try {
        let text = await askAI(prompt, systemMessage);
        
        // Safety net: in case the AI ignored instructions and still output JSON
        const trimmed = text.trim();
        if (trimmed.startsWith('```json') || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
            try {
                const cleanJson = trimmed.replace(/```json/g, '').replace(/```/g, '').trim();
                const parsed = JSON.parse(cleanJson);
                if (parsed.response) text = parsed.response;
                else if (parsed.message) text = parsed.message;
                else if (parsed.text) text = parsed.text;
            } catch (e) {
                // Formatting wasn't actually JSON, ignore
            }
        }
        
        return text;
    } catch (err) {
        console.warn('⚠️ AI Chat failed, using local fallback:', err.message);
        return runLocalChat(message, userContext);
    }
}

// ========== UTILS ==========

export function generateLearningPaths(skillGaps) {
    const allGaps = [...(skillGaps.critical || []), ...(skillGaps.improvement || [])];
    return allGaps.slice(0, 3).map((gap, i) => ({
        skill: gap.skill,
        priority: i + 1,
        estimatedTime: `${15 + i * 10}h`,
        readinessBoost: Math.round(5 + Math.random() * 10),
        courses: [
            { title: `${gap.skill} Masterclass`, provider: 'Udemy', url: '#', rating: 4.8, level: 'All Levels' }
        ]
    }));
}

// ========== INTERVIEW SYSTEM ==========

export async function generateInterviewQuestions(jobData, userLevel, matchScore, difficulty = 'medium') {
    const systemMessage = `You are an expert technical interviewer creating practical, hands-on interview questions. Respond ONLY with valid JSON.`;

    const prompt = `
    Generate exactly 3 practical interview questions for a "${jobData.title}" position.
    
    Job Details:
    - Required Skills: ${(jobData.requiredSkills || []).join(', ')}
    - Experience Level: ${jobData.experienceLevel || 'junior'}
    - Description: ${(jobData.description || '').substring(0, 500)}
    
    Candidate Info:
    - Level: ${userLevel || 'Beginner'}
    - Match Score: ${matchScore}%
    - Difficulty: ${difficulty}
    
    CRITICAL RULES:
    1. Questions must be PRACTICAL, NOT theoretical. Simulate real work tasks.
    2. For coding roles: Ask to write functions, debug code, or solve algorithms.
    3. For data roles: Ask to analyze data scenarios or write queries.
    4. For design roles: Ask to describe component designs or UX decisions.
    5. For marketing/business roles: Ask to create strategies or analyze scenarios.
    6. Adapt difficulty: "${difficulty}" level.
    7. Each question should test a different skill from the required skills.
    
    Return JSON:
    {
        "questions": [
            {
                "questionNumber": 1,
                "questionText": "Detailed practical question with context and specific task",
                "questionType": "coding|scenario|design|strategy|analysis|general",
                "difficulty": "easy|medium|hard",
                "expectedSkills": ["Skill1", "Skill2"],
                "evaluationCriteria": ["What to look for in a good answer"]
            }
        ]
    }
    `;

    try {
        const responseText = await askAI(prompt, systemMessage);
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleanJson);
    } catch (error) {
        console.warn("⚠️ AI question generation failed, using fallback:", error.message);
        return generateLocalInterviewQuestions(jobData, difficulty);
    }
}

function generateLocalInterviewQuestions(jobData, difficulty) {
    const skills = jobData.requiredSkills || [];
    const title = jobData.title || 'Software Developer';
    const level = jobData.experienceLevel || 'junior';
    
    const codingQuestions = [
        {
            questionText: `You're building a feature for a ${title} role. Write a function that takes an array of user objects (each with properties: name, email, skills) and returns only the users who have at least 2 skills matching the required skills: [${skills.slice(0, 3).join(', ')}]. Explain your approach and any edge cases you'd handle.`,
            questionType: 'coding',
            expectedSkills: skills.slice(0, 2),
            evaluationCriteria: ['Correct filtering logic', 'Edge case handling', 'Code clarity'],
        },
        {
            questionText: `A critical bug has been reported: the application's search feature returns duplicate results and is extremely slow on large datasets. As a ${title}, describe your debugging approach step-by-step, then propose a solution using ${skills[0] || 'your preferred technology'}. Include any data structures or algorithms you'd use to optimize performance.`,
            questionType: 'scenario',
            expectedSkills: [skills[0] || 'Problem Solving', 'Debugging'],
            evaluationCriteria: ['Systematic debugging approach', 'Performance awareness', 'Technical depth'],
        },
        {
            questionText: `Design and describe the architecture for a real-time notification system that needs to handle 10,000+ concurrent users. The system should use ${skills.slice(0, 2).join(' and ') || 'modern web technologies'}. Explain your technology choices, data flow, and how you'd handle scaling challenges.`,
            questionType: 'design',
            expectedSkills: skills.slice(0, 3),
            evaluationCriteria: ['Architecture understanding', 'Scalability thinking', 'Technology selection'],
        },
    ];

    const dataQuestions = [
        {
            questionText: `You've been given a dataset of customer transactions with columns: customer_id, transaction_date, amount, product_category, and region. Write a ${skills.includes('SQL') ? 'SQL query' : 'Python script'} to find the top 5 customers by total spending in each region for the last quarter. Explain your approach.`,
            questionType: 'analysis',
            expectedSkills: ['SQL', 'Data Analysis'],
            evaluationCriteria: ['Query correctness', 'Analytical thinking', 'Optimization'],
        },
        {
            questionText: `A stakeholder asks: "Our user retention dropped 15% last month." Using ${skills[0] || 'data analysis tools'}, describe exactly how you would investigate this. What data would you need? What metrics would you examine? What visualizations would you create?`,
            questionType: 'scenario',
            expectedSkills: ['Data Analysis', 'Statistics'],
            evaluationCriteria: ['Analytical framework', 'Metric selection', 'Communication'],
        },
        {
            questionText: `Design a dashboard that displays key business metrics for an e-commerce platform. Describe the 5 most critical KPIs you'd include, explain why each matters, and describe how you'd visualize them using ${skills.includes('Tableau') ? 'Tableau' : skills.includes('Power BI') ? 'Power BI' : 'your preferred visualization tool'}.`,
            questionType: 'design',
            expectedSkills: ['Data Visualization', 'Business Intelligence'],
            evaluationCriteria: ['KPI selection', 'Visualization choices', 'Business understanding'],
        },
    ];

    const designQuestions = [
        {
            questionText: `A client wants to redesign their mobile checkout flow. Currently, 60% of users abandon their cart. Using ${skills[0] || 'Figma'}, describe the exact screens you'd design, the UX principles you'd apply, and specific UI patterns you'd use to reduce abandonment. Be specific about layout, colors, and interactive elements.`,
            questionType: 'design',
            expectedSkills: ['UI/UX Design', 'User Research'],
            evaluationCriteria: ['UX principles', 'Problem-solving approach', 'Design specificity'],
        },
        {
            questionText: `Design a component system for a dashboard application. Describe 5 reusable components you'd create, their props/variants, and how they'd work together. Include accessibility considerations and responsive behavior.`,
            questionType: 'design',
            expectedSkills: ['CSS', 'Responsive Design'],
            evaluationCriteria: ['Component thinking', 'Accessibility', 'Reusability'],
        },
        {
            questionText: `Conduct a usability analysis of a login page that has these issues: 40% error rate on form submission, average 45 seconds to complete. What UX research methods would you use to identify problems? Propose 5 specific improvements with reasoning.`,
            questionType: 'analysis',
            expectedSkills: ['User Research', 'Usability Testing'],
            evaluationCriteria: ['Research methodology', 'Problem identification', 'Solution quality'],
        },
    ];

    // Select questions based on job title / skills
    const isData = /data|analyst|scientist|ml|machine learning|bi/i.test(title);
    const isDesign = /design|ux|ui|creative/i.test(title);
    const selectedQuestions = isData ? dataQuestions : isDesign ? designQuestions : codingQuestions;

    return {
        questions: selectedQuestions.map((q, i) => ({
            ...q,
            questionNumber: i + 1,
            difficulty: difficulty,
        })),
    };
}

export async function evaluateInterviewAnswer(question, answer, jobData) {
    const systemMessage = `You are an expert technical interviewer evaluating a candidate's answer. Respond ONLY with valid JSON.`;

    const prompt = `
    Evaluate this interview answer for a "${jobData.title}" position.
    
    Question: "${question.questionText}"
    Question Type: ${question.questionType}
    Expected Skills: ${(question.expectedSkills || []).join(', ')}
    Evaluation Criteria: ${(question.evaluationCriteria || []).join(', ')}
    
    Candidate's Answer:
    "${answer}"
    
    EVALUATION RULES:
    1. Score from 0-100 based on correctness, completeness, and reasoning quality.
    2. Be fair but rigorous — partial credit for partial answers.
    3. Check for technical accuracy and practical applicability.
    4. Consider the depth and clarity of explanations.
    5. Identify specific strengths and weaknesses.
    6. Provide actionable, encouraging feedback.
    7. An empty or very short answer (< 20 chars) should score 0-10.
    
    Return JSON:
    {
        "score": 0-100,
        "feedback": "Detailed 2-3 sentence feedback explaining the score",
        "strengths": ["Specific strength 1", "Strength 2"],
        "weaknesses": ["Specific area for improvement 1"],
        "correctness": true/false,
        "reasoning": "Brief explanation of evaluation logic"
    }
    `;

    try {
        const responseText = await askAI(prompt, systemMessage);
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleanJson);
    } catch (error) {
        console.warn("⚠️ AI evaluation failed, using local fallback:", error.message);
        return evaluateLocalAnswer(question, answer);
    }
}

function evaluateLocalAnswer(question, answer) {
    if (!answer || answer.trim().length < 20) {
        return {
            score: 5,
            feedback: "Your answer was too brief to evaluate properly. Please provide a detailed response with your reasoning and approach.",
            strengths: [],
            weaknesses: ["Answer is too short to demonstrate knowledge"],
            correctness: false,
            reasoning: "Insufficient content for evaluation",
        };
    }

    const wordCount = answer.split(/\s+/).length;
    const hasCode = /\b(function|const|let|var|def|class|import|return|if|for|while|select|from|where)\b/i.test(answer);
    const hasTechnicalTerms = /\b(api|database|server|client|component|algorithm|query|index|cache|async|promise|state|props)\b/i.test(answer);
    const hasStructure = /\b(first|then|next|finally|step|approach|solution|because|therefore)\b/i.test(answer);
    const hasExamples = /\b(for example|e\.g\.|such as|like|instance|consider)\b/i.test(answer);

    let score = 30; // base score for trying
    if (wordCount > 50) score += 10;
    if (wordCount > 100) score += 10;
    if (wordCount > 200) score += 5;
    if (hasCode) score += 15;
    if (hasTechnicalTerms) score += 10;
    if (hasStructure) score += 10;
    if (hasExamples) score += 5;

    score = Math.min(85, score); // Cap local evaluation at 85

    const strengths = [];
    const weaknesses = [];

    if (wordCount > 100) strengths.push("Provided a detailed response");
    if (hasCode) strengths.push("Included code/technical implementation");
    if (hasStructure) strengths.push("Well-structured approach");
    if (hasTechnicalTerms) strengths.push("Demonstrated technical vocabulary");
    if (hasExamples) strengths.push("Used concrete examples");

    if (wordCount < 50) weaknesses.push("Response could be more detailed");
    if (!hasCode && question.questionType === 'coding') weaknesses.push("Expected code implementation");
    if (!hasStructure) weaknesses.push("Could benefit from a more structured approach");
    if (!hasExamples) weaknesses.push("Adding specific examples would strengthen the answer");

    if (strengths.length === 0) strengths.push("Attempted to address the question");
    if (weaknesses.length === 0) weaknesses.push("Consider adding more technical depth");

    return {
        score,
        feedback: score >= 70
            ? `Good answer! You demonstrated solid understanding. ${weaknesses.length > 0 ? 'To improve further: ' + weaknesses[0] + '.' : ''}`
            : score >= 50
            ? `Decent attempt. You covered some important points, but your answer could be stronger. Focus on: ${weaknesses.slice(0, 2).join(', ')}.`
            : `Your answer needs more depth and detail. Try to be more specific and include practical examples or code when relevant.`,
        strengths,
        weaknesses,
        correctness: score >= 60,
        reasoning: "Evaluated based on response depth, technical content, structure, and examples (local evaluation mode).",
    };
}

