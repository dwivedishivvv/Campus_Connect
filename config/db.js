const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sponsorship_portal';

  mongoose.connection.on('connected', () => {
    console.log(`MongoDB connected: ${mongoose.connection.db.databaseName}`);
  });
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));
  mongoose.connection.on('disconnected', () => console.log('MongoDB disconnected'));

  const attempt = async () => {
    try {
      await mongoose.connect(uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    } catch (error) {
      console.error('Failed to connect to MongoDB:', error.message);
      console.log('Retrying in 5 seconds...');
      setTimeout(attempt, 5000);
    }
  };

  await attempt();
};

module.exports = connectDB;
