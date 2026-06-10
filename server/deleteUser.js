/**
 * Delete user coffeenmontaindew@gmail.com and all related records
 * Run: node server/deleteUser.js
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const EMAIL = 'coffeenmontaindew@gmail.com';

async function run() {
    const isAtlas = process.env.MONGODB_URI.startsWith('mongodb+srv');
    await mongoose.connect(process.env.MONGODB_URI, {
        ...(isAtlas && { tls: true, tlsAllowInvalidCertificates: true }),
        serverSelectionTimeoutMS: 15000,
    });

    console.log('Connected to MongoDB');

    const User = (await import('./models/User.js')).default;
    const CVAnalysis = (await import('./models/CVAnalysis.js')).default;
    const Interview = (await import('./models/Interview.js')).default;
    const JobApplication = (await import('./models/JobApplication.js')).default;
    const ChatMessage = (await import('./models/ChatMessage.js')).default;
    const RecruiterOutreach = (await import('./models/RecruiterOutreach.js')).default;
    const PendingSignup = (await import('./models/PendingSignup.js')).default;
    const UserNotification = (await import('./models/UserNotification.js')).default;

    const user = await User.findOne({ email: EMAIL });
    if (!user) {
        console.log(`User ${EMAIL} not found — nothing to delete.`);
        await mongoose.disconnect();
        return;
    }

    const uid = user._id;
    console.log(`Found user: ${user.name} (${user.email}) — ID: ${uid}`);

    const results = {
        cvAnalyses: (await CVAnalysis.deleteMany({ user: uid })).deletedCount,
        interviews: (await Interview.deleteMany({ user: uid })).deletedCount,
        applications: (await JobApplication.deleteMany({ applicant: uid })).deletedCount,
        outreach: (await RecruiterOutreach.deleteMany({ candidate: uid })).deletedCount,
        notifications: (await UserNotification.deleteMany({ user: uid })).deletedCount,
        pending: (await PendingSignup.deleteMany({ email: EMAIL })).deletedCount,
    };

    let chatDeleted = 0;
    try {
        chatDeleted = (await ChatMessage.deleteMany({ user: uid })).deletedCount;
    } catch { /* ChatMessage model may not exist */ }
    results.chatMessages = chatDeleted;

    await User.deleteOne({ _id: uid });
    results.user = 1;

    console.log('Deleted records:', results);
    console.log(`✅ User ${EMAIL} fully removed.`);

    await mongoose.disconnect();
}

run().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
