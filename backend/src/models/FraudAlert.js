import mongoose from "mongoose";

const fraudAlertSchema = new mongoose.Schema(
  {
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      required: true
    },
    recipientRole: {
      type: String,
      enum: ["merchant", "admin"],
      required: true
    },
    message: { type: String, required: true },
    channel: {
      type: String,
      enum: ["socket", "email", "sms"],
      required: true
    }
  },
  { timestamps: true }
);

const FraudAlert = mongoose.model("FraudAlert", fraudAlertSchema);

export default FraudAlert;
