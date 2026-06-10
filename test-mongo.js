const { MongoClient } = require('mongodb');
require('dotenv').config();

async function run() {
  const uri = process.env.MONGODB_URI;
  console.log('Connecting to', uri.split('@')[1] || uri); // Don't print password
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  try {
    await client.connect();
    console.log('? Successfully connected to MongoDB directly!');
    await client.db('admin').command({ ping: 1 });
    console.log('? Pinged admin database successfully!');
  } catch (error) {
    console.error('? Connection error details:');
    console.error(error);
  } finally {
    await client.close();
  }
}
run().catch(console.dir);
