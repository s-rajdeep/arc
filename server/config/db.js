const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    console.error('The server will continue running, but database features will not work.');
    console.error('Make sure MongoDB is running and MONGODB_URI is correct in your .env file.');
  }
};

module.exports = connectDB;
