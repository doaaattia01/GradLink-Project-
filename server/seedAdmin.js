/**
 * GradLink Admin Seed Script
 * Creates the initial super_admin user and default system configurations.
 *
 * Usage: node server/seedAdmin.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';
import SystemConfig from './models/SystemConfig.js';

dotenv.config();

const ADMIN_USER = {
    name: 'GradLink Admin',
    email: 'admin@gradlink.com',
    password: 'Admin@2026!',
    role: 'super_admin',
    isEmailVerified: true,
    onboardingComplete: true,
};

const DEFAULT_CONFIGS = [
    // Matching weights
    { key: 'matching.skill_weight', value: 0.40, category: 'matching', description: 'Weight for skill match in job matching algorithm' },
    { key: 'matching.experience_weight', value: 0.25, category: 'matching', description: 'Weight for experience match' },
    { key: 'matching.education_weight', value: 0.15, category: 'matching', description: 'Weight for education match' },
    { key: 'matching.career_alignment_weight', value: 0.10, category: 'matching', description: 'Weight for career track alignment' },
    { key: 'matching.interview_weight', value: 0.10, category: 'matching', description: 'Weight for interview score' },
    { key: 'matching.min_score_threshold', value: 60, category: 'matching', description: 'Minimum match score to show candidates' },
    { key: 'matching.fuzzy_matching', value: true, category: 'matching', description: 'Enable fuzzy skill name matching' },

    // Interview settings
    { key: 'interview.default_passing_score', value: 70, category: 'interview', description: 'Default passing threshold for interviews' },
    { key: 'interview.default_question_count', value: 3, category: 'interview', description: 'Number of questions per interview' },
    { key: 'interview.max_attempts', value: 3, category: 'interview', description: 'Maximum retry attempts per job interview' },
    { key: 'interview.retry_cooldown_hours', value: 24, category: 'interview', description: 'Hours to wait between retry attempts' },

    // Moderation
    { key: 'moderation.auto_approve_jobs', value: false, category: 'moderation', description: 'Auto-approve new job postings (skip review)' },
    { key: 'moderation.spam_detection', value: true, category: 'moderation', description: 'Enable automatic spam detection on job postings' },

    // Feature flags
    { key: 'feature.offline_mode', value: true, category: 'feature_flags', description: 'Enable offline-first capability' },
    { key: 'feature.ai_chat', value: true, category: 'feature_flags', description: 'Enable AI career advisor chat' },
    { key: 'feature.recruiter_agent', value: true, category: 'feature_flags', description: 'Enable AI recruiter scout agent' },
];

async function seedAdmin() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB\n');

        // Create admin user
        const existingAdmin = await User.findOne({ email: ADMIN_USER.email });
        if (existingAdmin) {
            console.log(`⚠️  Admin user already exists: ${ADMIN_USER.email}`);
            console.log(`   Role: ${existingAdmin.role}`);

            // Update to super_admin if needed
            if (existingAdmin.role !== 'super_admin') {
                existingAdmin.role = 'super_admin';
                await existingAdmin.save();
                console.log('   → Updated role to super_admin');
            }
        } else {
            const admin = await User.create(ADMIN_USER);
            console.log(`✅ Created super_admin user:`);
            console.log(`   Email: ${ADMIN_USER.email}`);
            console.log(`   Password: ${ADMIN_USER.password}`);
            console.log(`   ID: ${admin._id}\n`);
        }

        // Seed system configs
        let created = 0;
        let skipped = 0;

        for (const config of DEFAULT_CONFIGS) {
            const existing = await SystemConfig.findOne({ key: config.key });
            if (existing) {
                skipped++;
            } else {
                await SystemConfig.create(config);
                created++;
            }
        }

        console.log(`\n✅ System configs: ${created} created, ${skipped} already existed`);
        console.log('\n🚀 Admin seed complete!');
        console.log(`\n   Login at: http://localhost:5173/auth`);
        console.log(`   Email:    ${ADMIN_USER.email}`);
        console.log(`   Password: ${ADMIN_USER.password}`);
        console.log(`   Dashboard: http://localhost:5173/admin\n`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Seed error:', error);
        process.exit(1);
    }
}

seedAdmin();
