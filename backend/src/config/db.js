
import mongoose from "mongoose";
import { env } from "./env.js";

let isConnected = false;

const connectDB = async () => {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
      socketTimeoutMS: 45000,
    });

    isConnected = true;
    console.log(`MongoDB connected: ${conn.connection.name}`);

    return conn.connection;
  } catch (error) {
    isConnected = false;
    console.error("MongoDB connection failed:", error);
    throw error;
  }
};

export default connectDB;
