# FraudShield MVP

## Architecture

Frontend (React + Socket.io-client) -> Backend (Node/Express + MongoDB + Socket.io) -> Python ML Service (Flask + scikit-learn)

## Implemented Features

- JWT auth (`merchant` and `admin`) with role-based access
- Transaction ingestion API with schema fields:
  - `amount`, `sender`, `receiver`, `timestamp`, `location`, `deviceId`, `ipAddress`
- Feature engineering in backend (`avg amount`, `1h frequency`, `new device/location`, `night flag`, `receiver fraud history`)
- Fraud scoring via Flask `/predict` endpoint
- Alert threshold `fraud_score > 0.75`
  - Socket.io real-time alerts
  - Optional email (Nodemailer)
  - Optional SMS (Twilio)
- React dashboard pages:
  - Live feed with status badges
  - Analytics charts with Recharts
  - Fraud report PDF download
  - Fraud hotspots map with Leaflet

## Folder Layout

- `backend/` - Node/Express API + Socket.io + MongoDB models
- `frontend/` - React + Vite dashboard
- `ml-service/` - Flask model inference and trainer

## Environment Setup

### 1) Backend

Copy `backend/.env.example` to `backend/.env` and configure values.

### 2) ML Service

Train a model (PaySim Kaggle CSV):

```bash
cd ml-service
pip install -r requirements.txt
python model.py --dataset /path/to/paysim.csv --output fraud_model.pkl
```

Run service:

```bash
python app.py
```

### 3) Backend Run

```bash
cd backend
npm install
npm run dev
```

### 4) Frontend Run

```bash
cd frontend
npm install
npm run dev
```

Optional frontend env:

- `VITE_API_BASE=http://localhost:5000/api`
- `VITE_SOCKET_URL=http://localhost:5000`

## Key APIs

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/transactions/ingest`
- `GET /api/transactions`
- `GET /api/transactions/analytics`
- `GET /api/reports/fraud`

## Notes

- If no trained model is present, Flask uses a heuristic fallback score so demo flow still works.
- For production, use secure secrets, HTTPS, and per-merchant notification routing.
