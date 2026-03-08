# InjurySense — Sports Injury Risk Intelligence

![Python](https://img.shields.io/badge/Python-3.9+-blue?style=flat-square&logo=python)
![PyTorch](https://img.shields.io/badge/PyTorch-2.0+-red?style=flat-square&logo=pytorch)
![Flask](https://img.shields.io/badge/Flask-2.3+-black?style=flat-square&logo=flask)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

> Predict athlete injuries before they happen using a two-layer LSTM neural network trained on workload, mobility, and biomechanical time-series data.

![InjurySense Dashboard](https://i.imgur.com/placeholder.png)

---

## Overview

**InjurySense** is a full-stack sports medicine dashboard that uses deep learning to deliver real-time injury risk assessments for an entire squad. It combines a PyTorch LSTM backend with a clean, clinical web interface — built for team physicians, physiotherapists, and sports scientists.

### Key Features

- 🧠 **LSTM Prediction Engine** — Two-layer LSTM with batch normalisation and dropout, trained on sequential athlete time-series data
- ⚡ **Real-time Risk Scoring** — Combines ACWR, hip mobility, groin squeeze, workload change rates, and 30-day injury history
- 👥 **Squad Monitoring** — Compare risk profiles across your entire squad and identify high-risk clusters
- 📊 **Model Statistics** — Per-athlete R² scores, training vs validation loss curves, and feature importance
- 🏃 **Athlete Registration** — Register new athletes and track their biometrics over time
- 📋 **Clinical Recommendations** — Evidence-based recommendations alongside each prediction

---

## Model Architecture

```
Input (14-day sequence × 6 features)
        ↓
LSTM Layer 1  (hidden=64)
BatchNorm + Dropout(0.5)
        ↓
LSTM Layer 2  (hidden=32)
BatchNorm + Dropout(0.5)
        ↓
FC Layer (32 → 16) + ReLU + Dropout(0.25)
        ↓
FC Output (16 → 1)  →  Risk Score [0–1]
```

| Metric | Value |
|--------|-------|
| Mean Squared Error | 0.182 |
| Mean Absolute Error | 0.341 |
| R² Score | 0.713 |
| Classification Accuracy | 87% |
| Optimiser | Adam (lr=0.001) |
| Early Stopping | Patience = 30 |

### Input Features

| Feature | Description |
|---------|-------------|
| `workload_7d` | 7-day rolling training load (AU) |
| `acwr` | Acute:Chronic Workload Ratio |
| `hip_trend` | 7-day rolling hip mobility score |
| `groin_trend` | 7-day rolling groin squeeze score |
| `injuries_30d` | Injury count in past 30 days |
| `rest_days_7d` | Rest days in past 7 days |

---

## Project Structure

```
InjurySense_v2/
├── index.html              ← Frontend dashboard
├── css/
│   └── style.css
├── js/
│   └── app.js              ← Frontend logic + API integration
├── data/                   ← Place your 3 CSV files here
│   ├── game_workload.csv
│   ├── injuries.csv
│   └── metrics.csv
├── backend/
│   ├── backend.py          ← Flask API + LSTM training
│   ├── requirements.txt
│   └── models/             ← Auto-created, stores .pt files
└── run_backend.sh          ← Mac one-click setup script
```

---

## Getting Started

### Prerequisites

- Python 3.9+
- pip3
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/InjurySense.git
cd InjurySense
```

### 2. Download the CSV data

```bash
mkdir -p data && cd data
curl -L -o game_workload.csv https://raw.githubusercontent.com/swathikiran86/Sports-Injury-Analysis/main/game_workload.csv
curl -L -o injuries.csv https://raw.githubusercontent.com/swathikiran86/Sports-Injury-Analysis/main/injuries.csv
curl -L -o metrics.csv https://raw.githubusercontent.com/swathikiran86/Sports-Injury-Analysis/main/metrics.csv
cd ..
```

### 3. Install dependencies

```bash
pip3 install flask flask-cors torch pandas numpy scikit-learn
```

### 4. Start the backend

```bash
python3 backend/backend.py
```

On first run, the backend trains a separate LSTM model for each athlete (~1–2 minutes). You'll see:

```
🔧 Loading data and training LSTM models...
   30 athletes, 14400 rows.

Training athlete 1...
  Athlete 1: stop ep 67
  Athlete 1: MSE=0.0182 MAE=0.0934 R²=0.7341
...
✅ 30 models ready.
🚀 Open http://localhost:5000 in your browser
```

### 5. Open the dashboard

Go to **`http://localhost:5000`** in Chrome or Safari.

You'll see a green toast notification: **"Real LSTM models loaded ✓"**

> **Mac only:** If port 5000 is blocked by AirPlay Receiver, either disable it in *System Settings → General → AirDrop & Handoff*, or run on a different port:
> ```bash
> sed -i '' 's/port=5000/port=5001/' backend/backend.py
> sed -i '' 's/localhost:5000/localhost:5001/' js/app.js
> python3 backend/backend.py
> # Then visit http://localhost:5001
> ```

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Check server status and number of loaded models |
| `/athletes` | GET | All athletes with latest metrics from CSV |
| `/predict` | POST | Run LSTM prediction for given biometric inputs |
| `/metrics` | GET | Per-athlete MSE, MAE, R² scores |

### Example prediction request

```bash
curl -X POST http://localhost:5000/predict \
  -H "Content-Type: application/json" \
  -d '{
    "athlete_id": 1,
    "workload_7d": 420,
    "acwr": 1.3,
    "hip_trend": 0.65,
    "groin_trend": 0.60,
    "injuries_30d": 1,
    "rest_days_7d": 1
  }'
```

Response:
```json
{
  "risk": 72.4,
  "source": "lstm",
  "athlete": 1,
  "factors": {
    "workload": 68.1,
    "hip": 35.0,
    "groin": 40.0,
    "injury": 100.0,
    "rest": 85.7
  }
}
```

---

## Without the Backend

A fully standalone version (`InjurySense.html`) is included — all CSS and JS inlined, no dependencies, works by simply opening the file in any browser. Uses the formula-based risk calculator instead of LSTM.

| | Standalone HTML | With Backend |
|--|--|--|
| Setup | None | Python + pip |
| Risk calculation | Formula | Real LSTM |
| Per-athlete models | ✗ | ✓ |
| Model statistics | Static | Live |
| Works offline | ✓ | ✓ (after first run) |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `ModuleNotFoundError: flask_cors` | `pip3 install flask-cors` |
| `Address already in use` | Disable AirPlay Receiver or switch to port 5001 |
| `Backend offline — formula fallback` | Backend isn't running, repeat Step 4 |
| Site can't be reached | Use `http://127.0.0.1:5000` instead of localhost |
| `cd: no such file or directory` | Drag your project folder onto Terminal to get the correct path |

---

## Tech Stack

- **Frontend** — Vanilla HTML/CSS/JS, no frameworks
- **Backend** — Python, Flask, PyTorch, pandas, scikit-learn
- **Model** — 2-layer LSTM with BatchNorm, Dropout, Early Stopping
- **Data** — Sports injury dataset (game workload, injuries, biometric metrics)

---

## License

MIT License — free to use, modify, and distribute.

---

*Built with PyTorch · Flask · Vanilla JS*
