import "dotenv/config";
import mongoose from "mongoose";

const connectMongoDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error("MongoDB URI is not defined in environment variables");
  }

  await mongoose.connect(uri);
  console.log("MongoDB connected successfully");
};

export const disconnectMongoDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export default connectMongoDB;
