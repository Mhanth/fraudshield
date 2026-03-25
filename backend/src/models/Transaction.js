import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    txnId: { type: String, required: true, unique: true },
    sender: { type: String, required: true },
    receiver: { type: String, required: true },
    amount: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true }
    },
    deviceId: { type: String, required: true },
    ipAddress: { type: String, required: true },
    fraudScore: { type: Number, default: 0 },
    isFraud: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["safe", "suspicious", "fraud"],
      default: "safe"
    },
    merchantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  { timestamps: true }
);

transactionSchema.index({ sender: 1, timestamp: -1 });
transactionSchema.index({ receiver: 1, timestamp: -1 });

const Transaction = mongoose.model("Transaction", transactionSchema);

export default Transaction;
