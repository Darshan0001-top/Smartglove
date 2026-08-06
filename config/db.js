const mongoose = require('mongoose');

let isConnecting = null;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('replace_me') || uri.includes('xxxxx')) {
    return null;
  }

  // If already connected, return connection
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // If connection is in progress, wait for it
  if (mongoose.connection.readyState === 2 && isConnecting) {
    await isConnecting;
    return mongoose.connection;
  }

  try {
    isConnecting = mongoose.connect(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    const conn = await isConnecting;
    console.log(`✅ MongoDB Atlas Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    isConnecting = null;
    return null;
  }
};

// Handle connection events
mongoose.connection.on('disconnected', () => {
  console.log('⚠️ MongoDB disconnected. Attempting reconnection...');
  isConnecting = null;
});

mongoose.connection.on('error', (err) => {
  console.error(`❌ MongoDB error: ${err.message}`);
  isConnecting = null;
});

module.exports = connectDB;

