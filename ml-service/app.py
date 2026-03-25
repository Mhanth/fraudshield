from pathlib import Path

import joblib
import numpy as np
from flask import Flask, jsonify, request

MODEL_PATH = Path(__file__).resolve().parent / "fraud_model.pkl"

app = Flask(__name__)

if MODEL_PATH.exists():
    saved = joblib.load(MODEL_PATH)
    model = saved["model"]
    feature_columns = saved.get(
        "feature_columns",
        ["amount", "oldbalanceOrg", "newbalanceOrig", "oldbalanceDest", "newbalanceDest"],
    )
else:
    model = None
    feature_columns = ["amount", "oldbalanceOrg", "newbalanceOrig", "oldbalanceDest", "newbalanceDest"]


@app.get("/health")
def health():
    return jsonify({"ok": True, "model_loaded": model is not None})


@app.post("/predict")
def predict():
    payload = request.get_json(silent=True) or {}
    transaction = payload.get("transaction", {})
    engineered = payload.get("features", {})

    vector = {
        "amount": float(transaction.get("amount", engineered.get("amount", 0))),
        "oldbalanceOrg": float(engineered.get("avg_amount", 0)),
        "newbalanceOrig": float(
            max(
                float(engineered.get("avg_amount", 0))
                - float(transaction.get("amount", engineered.get("amount", 0))),
                0,
            )
        ),
        "oldbalanceDest": float(engineered.get("receiver_fraud_history_score", 0) * 1000),
        "newbalanceDest": float(engineered.get("receiver_fraud_history_score", 0) * 1000)
        + float(transaction.get("amount", engineered.get("amount", 0))),
    }

    features = np.array([[vector.get(col, 0.0) for col in feature_columns]], dtype=float)

    if model is None:
        heuristic = min(
            1.0,
            0.25 * float(engineered.get("amount_vs_avg_ratio", 1))
            + 0.15 * float(engineered.get("frequency_last_1h", 0))
            + 0.2 * float(engineered.get("is_new_device", 0))
            + 0.15 * float(engineered.get("is_new_location", 0))
            + 0.2 * float(engineered.get("is_night", 0))
            + 0.05 * float(engineered.get("receiver_fraud_history_score", 0)),
        )
        score = float(max(0.0, min(heuristic, 1.0)))
    else:
        score = float(model.predict_proba(features)[0][1])

    return jsonify({"fraud_score": score, "is_fraud": score > 0.75})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
