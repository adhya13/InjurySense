#!/bin/bash
# InjurySense — Mac Setup & Run Script
# Double-click this file, or run: bash run_backend.sh

echo ""
echo "╔══════════════════════════════════════╗"
echo "║   InjurySense — LSTM Backend Setup   ║"
echo "╚══════════════════════════════════════╝"
echo ""

# Check Python 3
if ! command -v python3 &>/dev/null; then
  echo "❌ Python 3 not found. Install from https://python.org"
  exit 1
fi

PYTHON=$(command -v python3)
echo "✓ Python: $($PYTHON --version)"

# Create virtual environment if needed
if [ ! -d "venv" ]; then
  echo ""
  echo "Creating virtual environment..."
  $PYTHON -m venv venv
fi

# Activate
source venv/bin/activate

# Install dependencies
echo ""
echo "Installing dependencies (first run may take a few minutes)..."
pip install -q -r backend/requirements.txt

echo ""
echo "✅ Dependencies installed."
echo ""

# Check data files
echo "Checking data files..."
for f in game_workload.csv injuries.csv metrics.csv; do
  if [ -f "data/$f" ]; then
    echo "  ✓ data/$f"
  else
    echo "  ❌ data/$f — MISSING"
    MISSING=1
  fi
done

if [ "$MISSING" = "1" ]; then
  echo ""
  echo "⚠️  Missing CSV files. Download them with:"
  echo ""
  echo "  mkdir -p data && cd data"
  echo "  curl -L -o game_workload.csv https://raw.githubusercontent.com/swathikiran86/Sports-Injury-Analysis/main/game_workload.csv"
  echo "  curl -L -o injuries.csv https://raw.githubusercontent.com/swathikiran86/Sports-Injury-Analysis/main/injuries.csv"
  echo "  curl -L -o metrics.csv https://raw.githubusercontent.com/swathikiran86/Sports-Injury-Analysis/main/metrics.csv"
  echo ""
  read -p "Press Enter after downloading to continue, or Ctrl+C to exit..."
fi

echo ""
echo "🚀 Starting LSTM backend on http://localhost:5000"
echo "   (Training ~30 athlete models — takes 1–2 minutes on first run)"
echo ""
echo "   Keep this terminal open while using the dashboard."
echo "   Open index.html in your browser to launch InjurySense."
echo ""

python3 backend/backend.py
