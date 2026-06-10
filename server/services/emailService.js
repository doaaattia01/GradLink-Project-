import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

let transporter = null;

function getTransporter() {
    if (transporter) return transporter;

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (!host || !user || !pass) {
        throw new Error('Email is not configured. Add SMTP_HOST, EMAIL_USER, EMAIL_PASS, and EMAIL_FROM to .env.');
    }

    transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
    });

    return transporter;
}

export function generateOTP() {
    // Use a CSPRNG — Math.random() is not cryptographically secure and produces
    // predictable sequences an attacker can guess once a few OTPs leak.
    return crypto.randomInt(100000, 1000000).toString();
}

function renderEmailShell(title, body) {
    return `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 28px;background:#0f172a;border-radius:20px;border:1px solid rgba(99,102,241,.25);color:#e2e8f0;">
        <div style="text-align:center;margin-bottom:24px;">
            <div style="display:inline-flex;align-items:center;gap:10px;font-size:26px;font-weight:800;color:#8b5cf6;">GradLink</div>
        </div>
        <h2 style="margin:0 0 12px;font-size:24px;color:#f8fafc;text-align:center;">${title}</h2>
        ${body}
    </div>`;
}

async function sendMail({ to, subject, html }) {
    const transport = getTransporter();
    const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
    await transport.sendMail({
        from: `"GradLink" <${from}>`,
        to,
        subject,
        html,
    });
}

export async function sendVerificationEmail(toEmail, userName, code) {
    const html = renderEmailShell(
        'Verify Your Email',
        `
        <p style="color:#cbd5e1;font-size:15px;line-height:1.6;text-align:center;margin:0 0 20px;">
            Hi <strong style="color:#fff;">${userName}</strong>, use this one-time code to verify your GradLink account.
        </p>
        <div style="margin:0 auto 20px;max-width:320px;padding:18px;border-radius:16px;text-align:center;background:linear-gradient(135deg, rgba(99,102,241,.18), rgba(6,182,212,.16));border:1px solid rgba(99,102,241,.35);">
            <div style="font-family:'Courier New',monospace;font-size:36px;letter-spacing:10px;font-weight:800;color:#f8fafc;">${code}</div>
        </div>
        <p style="color:#94a3b8;font-size:13px;text-align:center;margin:0;">
            This code expires in 10 minutes.
        </p>
        `
    );

    try {
        await sendMail({
            to: toEmail,
            subject: `${code} - Your GradLink verification code`,
            html,
        });
        return { success: true };
    } catch (error) {
        console.error('Verification email send error:', error);
        return { success: false, message: error.message || 'Failed to send email' };
    }
}

export async function sendApplicationStatusEmail({ toEmail, userName, jobTitle, status, companyName }) {
    const statusLabel = status === 'shortlisted' ? 'Shortlisted' : 'Application Update';
    const bodyCopy = status === 'shortlisted'
        ? `Great news, <strong style="color:#fff;">${userName}</strong>! You were shortlisted for <strong style="color:#fff;">${jobTitle}</strong>${companyName ? ` at <strong style="color:#fff;">${companyName}</strong>` : ''}.`
        : `Hi <strong style="color:#fff;">${userName}</strong>, your application for <strong style="color:#fff;">${jobTitle}</strong>${companyName ? ` at <strong style="color:#fff;">${companyName}</strong>` : ''} was updated to <strong style="color:#fff;">${status}</strong>.`;

    const html = renderEmailShell(
        statusLabel,
        `<p style="color:#cbd5e1;font-size:15px;line-height:1.7;text-align:center;margin:0;">${bodyCopy}</p>`
    );

    try {
        await sendMail({
            to: toEmail,
            subject: `${statusLabel} - GradLink`,
            html,
        });
        return { success: true };
    } catch (error) {
        console.error('Application status email send error:', error);
        return { success: false, message: error.message || 'Failed to send email' };
    }
}
