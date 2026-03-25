import axios from "axios";

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:5001/predict";

export const getFraudPrediction = async (payload) => {
  try {
    const response = await axios.post(ML_SERVICE_URL, payload, { timeout: 3000 });
    return response.data;
  } catch (error) {
    return {
      fraud_score: 0,
      is_fraud: false,
      model_unavailable: true,
      reason: error.message
    };
  }
};
