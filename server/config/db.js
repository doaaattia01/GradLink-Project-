import mongoose from 'mongoose';

const connectDB = async () => {
    try {
        const isAtlas = process.env.MONGODB_URI.startsWith('mongodb+srv');
        const conn = await mongoose.connect(process.env.MONGODB_URI, {
            // Fix for Node.js v24+ OpenSSL 3.x TLS issues with MongoDB Atlas
            ...(isAtlas && { tls: true, tlsAllowInvalidCertificates: true }),
            // Connection pool settings for stability
            serverSelectionTimeoutMS: 15000,
            socketTimeoutMS: 45000,
            maxPoolSize: 10,
            minPoolSize: 2,
            retryWrites: true,
            retryReads: true,
        });
        console.log(`✅ MongoDB connected: ${conn.connection.host}`);

        // Handle connection events for resilience
        mongoose.connection.on('error', (err) => {
            console.error('❌ MongoDB connection error:', err.message);
        });

        mongoose.connection.on('disconnected', () => {
            console.warn('⚠️ MongoDB disconnected — will auto-reconnect');
        });

        mongoose.connection.on('reconnected', () => {
            console.log('✅ MongoDB reconnected');
        });

        return conn;
    } catch (error) {
        console.error(`❌ MongoDB connection error: ${error.message}`);
        return null;
    }
};

export default connectDB;
