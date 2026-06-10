import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import {
    extractTextFromFile,
    getCvContentDiagnostics,
    hasParseableCvContent,
    isEffectivelyEmptyCvText,
} from './aiService.js';
import {
    buildCvViewModel,
    generateCvDocxBlob,
    generateCvPdfBlob,
    getCvTextContent,
} from '../../src/lib/cvTemplates.js';

const VALID_CV_TEXT = `John Doe
Email john@example.com Phone +1 555 123 4567
Summary Frontend developer with React JavaScript HTML CSS experience building responsive applications.
Experience Software Developer at Tech Company developed web interfaces and implemented REST APIs.
Projects Portfolio Website built with React and Node.js.
Education Bachelor of Computer Science University.
Skills JavaScript, React, Node, Express, MongoDB, Git, REST, CSS, HTML.`;

async function createDocxBuffer(text) {
    const zip = new JSZip();
    const paragraphs = text
        .split('\n')
        .map((line) => `<w:p><w:r><w:t xml:space="preserve">${line}</w:t></w:r></w:p>`)
        .join('');

    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
    zip.folder('_rels').file('.rels', `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
    zip.folder('word').file('document.xml', `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paragraphs}<w:sectPr/></w:body>
</w:document>`);

    return zip.generateAsync({ type: 'nodebuffer' });
}

function createPdfBuffer(text) {
    const doc = new jsPDF();
    doc.text(text, 10, 10, { maxWidth: 180 });
    return Buffer.from(doc.output('arraybuffer'));
}

async function expectParseable(buffer, mimetype, filename) {
    const text = await extractTextFromFile(buffer, mimetype, filename);
    assert.equal(isEffectivelyEmptyCvText(text), false, `${filename} should not be empty-like`);
    assert.equal(hasParseableCvContent(text), true, `${filename} should have parseable CV content`);
}

async function expectExtractorRejected(buffer, mimetype, filename) {
    await assert.rejects(
        () => extractTextFromFile(buffer, mimetype, filename),
        /Failed to extract text/,
        `${filename} should be rejected by the extractor`
    );
}

async function expectExtractorRejectedWithCode(buffer, mimetype, filename, code) {
    await assert.rejects(
        () => extractTextFromFile(buffer, mimetype, filename),
        (error) => error?.code === code,
        `${filename} should be rejected with ${code}`
    );
}

async function expectUnparseable(buffer, mimetype, filename) {
    const text = await extractTextFromFile(buffer, mimetype, filename);
    assert.equal(getCvContentDiagnostics(text).parseable, false, `${filename} should be rejected as non-CV content`);
}

async function expectEmptyLike(buffer, mimetype, filename) {
    const text = await extractTextFromFile(buffer, mimetype, filename);
    assert.equal(isEffectivelyEmptyCvText(text), true, `${filename} should be treated as empty content`);
    assert.equal(getCvContentDiagnostics(text).parseable, false, `${filename} should not be parseable CV content`);
}

await expectParseable(
    await createDocxBuffer(VALID_CV_TEXT),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'valid-cv.docx'
);

await expectParseable(
    createPdfBuffer(VALID_CV_TEXT),
    'application/pdf',
    'valid-cv.pdf'
);

await expectExtractorRejectedWithCode(
    createPdfBuffer(''),
    'application/pdf',
    'empty.pdf',
    'PDF_TEXT_TOO_LOW'
);

await expectExtractorRejected(
    await createDocxBuffer(''),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'empty.docx'
);

await expectExtractorRejectedWithCode(
    createPdfBuffer('hello'),
    'application/pdf',
    'too-short.pdf',
    'PDF_TEXT_TOO_LOW'
);

await expectParseable(
    createPdfBuffer(`JOHN DOE
john@example.com | +1 555 123 4567 | Cairo
Frontend Developer
Tech Company | 2023 - Present
Built production React and Node.js features for customer dashboards and internal tools.
Bachelor of Computer Science
JavaScript React Node Express MongoDB Git REST APIs CSS HTML`),
    'application/pdf',
    'realistic-cv.pdf'
);

await expectParseable(
    createPdfBuffer(`Jane Smith
jane@example.com | +20 100 555 1212 | linkedin.com/in/janesmith
Professional Profile
Software engineer focused on customer-facing products, support tooling, and frontend delivery.
Core Competencies
JavaScript, React, TypeScript, Git, REST APIs, HTML, CSS, Jira
Work History
Frontend Engineer | Bright Apps | 2022 - Present
- Built dashboard features and maintained reusable UI components.
Employment History
Support Engineer | Help Desk Co | 2020 - 2022
- Resolved technical issues and documented recurring workflows.
Education
Bachelor of Information Systems, Cairo University`),
    'application/pdf',
    'work-history-cv.pdf'
);

await expectParseable(
    await createDocxBuffer(`Sam Lee
sam@example.com | github.com/samlee | +1 555 987 0000
Career Summary
Data analyst with SQL, Excel, Tableau, and Power BI experience supporting reporting and forecasting.
Technical Skills
SQL, Excel, Tableau, Power BI, Python, Git
Relevant Experience
Data Analyst | Market Insights | Jan 2023 - Current
- Built weekly KPI dashboards and automated reporting workflows.
Projects
Sales Forecast Model
- Created a Python model to support monthly planning.
Education
Bachelor of Business Analytics`),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'professional-profile.docx'
);

await expectUnparseable(
    createPdfBuffer(`The history of software engineering is broad and interesting.
This article discusses how teams collaborate, how products evolve over time,
and why communication matters in modern organizations. It contains paragraphs
of prose but no contact details, no employment history, no education section,
and no resume-style structure.`),
    'application/pdf',
    'essay.pdf'
);

const letterSpacedPdfText = `J o h n  D o e  R e s u m e
E m a i l  j o h n @ e x a m p l e . c o m  P h o n e  5 5 5 1 2 3 4 5 6 7
S u m m a r y  F r o n t e n d  d e v e l o p e r  w i t h  R e a c t  J a v a S c r i p t  H T M L  C S S  e x p e r i e n c e
E x p e r i e n c e  S o f t w a r e  D e v e l o p e r  a t  T e c h  C o m p a n y
E d u c a t i o n  B a c h e l o r  C o m p u t e r  S c i e n c e
S k i l l s  J a v a S c r i p t  R e a c t  N o d e  E x p r e s s  M o n g o D B  G i t`;

assert.equal(isEffectivelyEmptyCvText(letterSpacedPdfText), false, 'letter-spaced CV text should not be empty-like');
assert.equal(hasParseableCvContent(letterSpacedPdfText), true, 'letter-spaced CV text should remain parseable');

const websiteViewModel = buildCvViewModel({
    summary: 'Frontend developer with practical React, JavaScript, Node, and REST API experience.',
    contact: {
        email: 'john@example.com',
        phone: '+1 555 123 4567',
        location: 'Cairo',
    },
    skills: {
        core: ['JavaScript', 'React', 'Node', 'Express', 'MongoDB', 'Git', 'REST', 'HTML', 'CSS'],
        additional: [],
    },
    experiences: [{
        title: 'Frontend Developer',
        company: 'Tech Company',
        duration: '2024 - Present',
        details: ['Developed responsive web interfaces with React and integrated REST APIs.'],
    }],
    projects: [{
        name: 'Portfolio Website',
        details: ['Built a professional portfolio using React, Node.js, and CSS.'],
    }],
    education: ['Bachelor of Computer Science, University'],
    certifications: ['Meta Frontend Developer Certificate'],
}, { name: 'John Doe', email: 'john@example.com' }, 'modern');

assert.equal(hasParseableCvContent(getCvTextContent(websiteViewModel)), true, 'website CV text should be parseable');
const websiteDocxBlob = await generateCvDocxBlob(websiteViewModel);
await expectParseable(
    Buffer.from(await websiteDocxBlob.arrayBuffer()),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'website-generated-cv.docx'
);

const websitePdfBlob = await generateCvPdfBlob(websiteViewModel, 'modern');
await expectParseable(
    Buffer.from(await websitePdfBlob.arrayBuffer()),
    'application/pdf',
    'website-generated-cv.pdf'
);

console.log('CV extraction regression tests passed');
