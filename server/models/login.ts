import mongoose from "mongoose";

const codeSchema = new mongoose.Schema({
  _id: String,
  code_hash: { type: String, required: true },
  email: { type: String, required: true, index: true },
  username: String,
  ip: { type: String, required: true, index: true },
  tries: { type: Number, default: 0 },
  used: { type: Boolean, default: false },
  expires_at: { type: Date, required: true },
  // Kept for a day after use, the hourly and daily limits count them
  created_at: { type: Date, default: Date.now, expires: 86_400 },
});

const sessionSchema = new mongoose.Schema({
  _id: String,
  dev: { type: mongoose.Schema.Types.ObjectId, ref: "Dev", required: true, index: true },
  expires_at: { type: Date, required: true, expires: 0 },
});

export const Code = mongoose.model("Code", codeSchema);
export const Session = mongoose.model("Session", sessionSchema);
