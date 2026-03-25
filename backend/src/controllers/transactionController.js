import Transaction from "../models/Transaction.js";
import { triggerFraudAlerts } from "../services/alertService.js";
import { buildFeatures } from "../services/featureService.js";
import { getFraudPrediction } from "../services/mlService.js";
import { emitTransaction } from "../services/socketService.js";

const getStatus = (score) => {
  if (score > 0.75) return "fraud";
  if (score > 0.5) return "suspicious";
  return "safe";
};

export const ingestTransaction = async (req, res) => {
  try {
    const payload = req.body;

    const requiredFields = ["txnId", "sender", "receiver", "amount", "location", "deviceId", "ipAddress"];
    for (const field of requiredFields) {
      if (payload[field] === undefined || payload[field] === null) {
        return res.status(400).json({ message: `Missing field: ${field}` });
      }
    }

    const features = await buildFeatures(payload);
    const prediction = await getFraudPrediction({ transaction: payload, features });

    const fraudScore = Number(prediction.fraud_score || 0);
    const isFraud = Boolean(prediction.is_fraud || fraudScore > 0.75);
    const status = getStatus(fraudScore);

    const transaction = await Transaction.create({
      txnId: payload.txnId,
      sender: payload.sender,
      receiver: payload.receiver,
      amount: payload.amount,
      timestamp: payload.timestamp || new Date(),
      location: payload.location,
      deviceId: payload.deviceId,
      ipAddress: payload.ipAddress,
      merchantId: req.user._id,
      fraudScore,
      isFraud,
      status
    });

    emitTransaction(transaction);

    if (fraudScore > 0.75) {
      await triggerFraudAlerts(transaction);
    }

    return res.status(201).json({
      transaction,
      features,
      prediction
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to ingest transaction", error: error.message });
  }
};

export const listTransactions = async (req, res) => {
  try {
    const filter = req.user.role === "merchant" ? { merchantId: req.user._id } : {};

    const transactions = await Transaction.find(filter).sort({ timestamp: -1 }).limit(200);
    return res.json({ transactions });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch transactions", error: error.message });
  }
};

export const getAnalytics = async (req, res) => {
  try {
    const baseMatch = req.user.role === "merchant" ? { merchantId: req.user._id } : {};

    const [summary, byHour, byLocation] = await Promise.all([
      Transaction.aggregate([
        { $match: baseMatch },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            fraud: { $sum: { $cond: ["$isFraud", 1, 0] } },
            suspicious: { $sum: { $cond: [{ $eq: ["$status", "suspicious"] }, 1, 0] } },
            totalAmount: { $sum: "$amount" }
          }
        }
      ]),
      Transaction.aggregate([
        { $match: baseMatch },
        {
          $group: {
            _id: { $hour: "$timestamp" },
            total: { $sum: 1 },
            fraud: { $sum: { $cond: ["$isFraud", 1, 0] } },
            amount: { $sum: "$amount" }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Transaction.aggregate([
        { $match: { ...baseMatch, isFraud: true } },
        {
          $group: {
            _id: {
              lat: "$location.lat",
              lng: "$location.lng"
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 200 }
      ])
    ]);

    return res.json({
      summary: summary[0] || { total: 0, fraud: 0, suspicious: 0, totalAmount: 0 },
      byHour,
      byLocation
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch analytics", error: error.message });
  }
};
