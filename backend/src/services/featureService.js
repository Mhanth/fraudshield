import Transaction from "../models/Transaction.js";

export const buildFeatures = async (input) => {
  const now = input.timestamp ? new Date(input.timestamp) : new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const [senderTransactions, oneHourCount, sameDeviceCount] = await Promise.all([
    Transaction.find({ sender: input.sender }).sort({ timestamp: -1 }).limit(50),
    Transaction.countDocuments({ sender: input.sender, timestamp: { $gte: oneHourAgo } }),
    Transaction.countDocuments({ sender: input.sender, deviceId: input.deviceId })
  ]);

  const avgAmount =
    senderTransactions.length > 0
      ? senderTransactions.reduce((sum, tx) => sum + tx.amount, 0) / senderTransactions.length
      : input.amount;

  const knownLocations = new Set(
    senderTransactions.map((tx) => `${tx.location?.lat?.toFixed(3)}:${tx.location?.lng?.toFixed(3)}`)
  );
  const locationKey = `${Number(input.location.lat).toFixed(3)}:${Number(input.location.lng).toFixed(3)}`;

  const receiverFraudCount = await Transaction.countDocuments({
    receiver: input.receiver,
    isFraud: true
  });

  const hour = now.getHours();
  const isNight = hour >= 23 || hour <= 5 ? 1 : 0;

  return {
    amount: Number(input.amount),
    avg_amount: Number(avgAmount.toFixed(2)),
    amount_vs_avg_ratio: Number((input.amount / Math.max(avgAmount, 1)).toFixed(4)),
    frequency_last_1h: oneHourCount,
    is_new_device: sameDeviceCount === 0 ? 1 : 0,
    is_new_location: knownLocations.has(locationKey) ? 0 : 1,
    hour_of_day: hour,
    is_night: isNight,
    receiver_fraud_history_score: receiverFraudCount
  };
};
