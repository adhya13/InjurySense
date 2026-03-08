"""
InjurySense — Flask Backend
Run: python3 backend/backend.py
Open: http://localhost:5000
"""

import os, warnings, mimetypes
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.optim as optim
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from flask import Flask, request, jsonify, Response

warnings.filterwarnings("ignore")

ROOT_DIR  = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA_DIR  = os.path.join(ROOT_DIR, 'data')
MODEL_DIR = os.path.join(os.path.dirname(__file__), 'models')
LOOKBACK  = 14
FEATURES  = ['workload_7d', 'acwr', 'hip_trend', 'groin_trend', 'injuries_30d', 'rest_days_7d']
TARGET    = 'overall_risk'

os.makedirs(MODEL_DIR, exist_ok=True)

app = Flask(__name__)

# ── CORS ─────────────────────────────────────────────────────────────────────
@app.after_request
def cors(r):
    r.headers['Access-Control-Allow-Origin']  = '*'
    r.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    r.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    return r

@app.route('/predict', methods=['OPTIONS'])
@app.route('/metrics', methods=['OPTIONS'])
@app.route('/athletes', methods=['OPTIONS'])
def preflight(): return '', 204

# ── Serve frontend files ──────────────────────────────────────────────────────
def serve_file(rel_path):
    full = os.path.join(ROOT_DIR, rel_path)
    if not os.path.isfile(full):
        return Response('Not found', status=404)
    mime, _ = mimetypes.guess_type(full)
    with open(full, 'rb') as f:
        return Response(f.read(), mimetype=mime or 'text/plain')

@app.route('/')
def index(): return serve_file('index.html')

@app.route('/css/<path:p>')
def css(p): return serve_file(f'css/{p}')

@app.route('/js/<path:p>')
def js(p): return serve_file(f'js/{p}')

# ── LSTM ──────────────────────────────────────────────────────────────────────
class LSTMModel(nn.Module):
    def __init__(self, input_size, hidden_size=64, dropout=0.5):
        super().__init__()
        self.lstm1    = nn.LSTM(input_size, hidden_size, batch_first=True)
        self.bn1      = nn.BatchNorm1d(hidden_size)
        self.dropout1 = nn.Dropout(dropout)
        self.lstm2    = nn.LSTM(hidden_size, hidden_size // 2, batch_first=True)
        self.bn2      = nn.BatchNorm1d(hidden_size // 2)
        self.dropout2 = nn.Dropout(dropout)
        self.fc1      = nn.Linear(hidden_size // 2, 16)
        self.dropout3 = nn.Dropout(dropout / 2)
        self.fc2      = nn.Linear(16, 1)

    def forward(self, x):
        x, _ = self.lstm1(x)
        x = self.bn1(x[:, -1, :]);  x = self.dropout1(x)
        x, _ = self.lstm2(x.unsqueeze(1))
        x = self.bn2(x[:, -1, :]);  x = self.dropout2(x)
        x = torch.relu(self.fc1(x)); x = self.dropout3(x)
        return self.fc2(x)

class EarlyStopping:
    def __init__(self, patience=30):
        self.patience = patience; self.counter = 0
        self.best = None; self.early_stop = False
    def __call__(self, v):
        s = -v
        if self.best is None: self.best = s
        elif s < self.best:
            self.counter += 1
            if self.counter >= self.patience: self.early_stop = True
        else: self.best = s; self.counter = 0

# ── Feature engineering ───────────────────────────────────────────────────────
def engineer(df):
    df = df.copy().sort_values(['athlete_id','date'])
    g  = df.groupby('athlete_id')
    df['workload_7d']  = g['game_workload'].transform(lambda x: x.rolling(7,  min_periods=1).sum())
    w28 = g['game_workload'].transform(lambda x: x.rolling(28, min_periods=1).mean())
    w7  = g['game_workload'].transform(lambda x: x.rolling(7,  min_periods=1).mean())
    df['acwr']         = (w7 / w28.replace(0, np.nan)).fillna(1.0)
    df['rest_days_7d'] = g['resting'].transform(lambda x: x.rolling(7,  min_periods=1).sum())
    df['hip_trend']    = g['hip_mobility'].transform(lambda x: x.rolling(7,  min_periods=1).mean())
    df['groin_trend']  = g['groin_squeeze'].transform(lambda x: x.rolling(7,  min_periods=1).mean())
    df['injuries_30d'] = g['injuries_status'].transform(lambda x: x.rolling(30, min_periods=1).sum())
    std = df['workload_7d'].std() + 1e-8
    df['workload_risk'] = 1 / (1 + np.exp(-(df['workload_7d'] - df['workload_7d'].mean()) / std))
    df[TARGET] = (
        df['workload_risk'] * 0.2 +
        (1 - df['hip_trend'].clip(0,1)) * 0.2 +
        (1 - df['groin_trend'].clip(0,1)) * 0.2 +
        (df['injuries_30d'] > 0).astype(float) * 0.2 +
        (1 - df['rest_days_7d'] / 7).clip(0,1) * 0.2
    )
    df.replace([np.inf,-np.inf], np.nan, inplace=True)
    return df.fillna(method='bfill').fillna(method='ffill').fillna(0)

def load_data():
    gw  = pd.read_csv(os.path.join(DATA_DIR,'game_workload.csv'), parse_dates=['date'])
    inj = pd.read_csv(os.path.join(DATA_DIR,'injuries.csv'),      parse_dates=['date'])
    met = pd.read_csv(os.path.join(DATA_DIR,'metrics.csv'),       parse_dates=['date'])
    for df in [gw, inj, met]:
        df.columns = df.columns.str.lower().str.strip()
        for c in df.columns:
            if 'athlete' in c and 'id' in c: df.rename(columns={c:'athlete_id'}, inplace=True); break
    merged = gw.merge(inj, on=['athlete_id','date'], how='left').merge(met, on=['athlete_id','date'], how='left')
    if 'injuries_status' in merged.columns:
        merged['injuries_status'] = merged['injuries_status'].map({'non_injured':0,'injured':1}).fillna(0)
    else:
        merged['injuries_status'] = 0
    merged = merged.sort_values(['athlete_id','date'])
    def rest(g):
        r,c=[],0
        for w in g['game_workload']: c=c+1 if w==0 else 0; r.append(c)
        return r
    merged['resting'] = merged.groupby('athlete_id', group_keys=False).apply(
        lambda g: pd.Series(rest(g), index=g.index))
    for kw, col in [('hip','hip_mobility'),('groin','groin_squeeze')]:
        found = next((c for c in merged.columns if kw in c), None)
        if found and found != col: merged.rename(columns={found:col}, inplace=True)
    if 'hip_mobility'  not in merged.columns: merged['hip_mobility']  = 0.70
    if 'groin_squeeze' not in merged.columns: merged['groin_squeeze'] = 0.65
    return engineer(merged)

def make_seqs(df):
    X, y = [], []
    for i in range(len(df) - LOOKBACK):
        X.append(df[FEATURES].iloc[i:i+LOOKBACK].values)
        y.append(df[TARGET].iloc[i+LOOKBACK])
    return np.array(X), np.array(y)

def train_one(aid, adf):
    adf = adf.sort_values('date').reset_index(drop=True)
    sx, sy = StandardScaler(), StandardScaler()
    ds = adf.copy()
    ds[FEATURES] = sx.fit_transform(ds[FEATURES])
    ds[TARGET]   = sy.fit_transform(ds[[TARGET]])
    X, y = make_seqs(ds)
    if len(X) < 10: print(f"  Athlete {aid}: not enough data"); return None
    nt, nv = int(len(X)*.7), int(len(X)*.15)
    Xt=torch.tensor(X[:nt],dtype=torch.float32); yt=torch.tensor(y[:nt],dtype=torch.float32).unsqueeze(1)
    Xv=torch.tensor(X[nt:nt+nv],dtype=torch.float32); yv=torch.tensor(y[nt:nt+nv],dtype=torch.float32).unsqueeze(1)
    Xte=torch.tensor(X[nt+nv:],dtype=torch.float32); yte=torch.tensor(y[nt+nv:],dtype=torch.float32).unsqueeze(1)
    model=LSTMModel(len(FEATURES)); crit=nn.MSELoss(); opt=optim.Adam(model.parameters(),lr=0.001,weight_decay=1e-5); es=EarlyStopping()
    for ep in range(150):
        model.train(); opt.zero_grad(); loss=crit(model(Xt),yt); loss.backward(); opt.step()
        model.eval()
        with torch.no_grad(): vl=crit(model(Xv),yv).item()
        es(vl)
        if es.early_stop: print(f"  Athlete {aid}: stop ep {ep}"); break
    model.eval()
    with torch.no_grad(): yp=model(Xte).numpy()
    m={'mse':0,'mae':0,'r2':0}
    if len(yte)>0:
        yt_o=sy.inverse_transform(yte.numpy()); yp_o=sy.inverse_transform(yp)
        m={'mse':round(float(mean_squared_error(yt_o,yp_o)),4),
           'mae':round(float(mean_absolute_error(yt_o,yp_o)),4),
           'r2': round(float(r2_score(yt_o,yp_o)) if len(yt_o)>1 else 0,4)}
    print(f"  Athlete {aid}: MSE={m['mse']} MAE={m['mae']} R²={m['r2']}")
    torch.save(model.state_dict(), os.path.join(MODEL_DIR,f'athlete_{aid}.pt'))
    return {'model':model,'scaler_X':sx,'scaler_y':sy,'metrics':m,'n_seq':len(X),'last':X[-1]}

# ── Train on startup ──────────────────────────────────────────────────────────
model_store={}; full_df=pd.DataFrame(); GM={'mse':0,'mae':0,'r2':0}
print("\n🔧 Loading data and training LSTM models...")
try:
    full_df = load_data()
    aids = sorted(full_df['athlete_id'].unique())
    print(f"   {len(aids)} athletes, {len(full_df)} rows.\n")
    for aid in aids:
        print(f"Training athlete {aid}...")
        r = train_one(aid, full_df[full_df['athlete_id']==aid])
        if r: model_store[aid]=r
    print(f"\n✅ {len(model_store)} models ready.\n")
    GM={'mse':round(float(np.mean([v['metrics']['mse'] for v in model_store.values()])),4),
        'mae':round(float(np.mean([v['metrics']['mae'] for v in model_store.values()])),4),
        'r2': round(float(np.mean([v['metrics']['r2']  for v in model_store.values()])),4)}
except Exception as e:
    print(f"❌ {e}\n   Put CSVs in the data/ folder.\n")

# ── Helpers ───────────────────────────────────────────────────────────────────
def sig(x): return 1/(1+np.exp(-x))
def formula(w,a,h,g,inj,rest):
    return (sig((w-300)/120)+max(0,min(1,1-h))+max(0,min(1,1-g))+(1 if inj>0 else 0)+max(0,min(1,1-rest/7)))*0.2
def factors(w,a,h,g,inj,rest):
    return {'workload':round(sig((w-300)/120)*100,1),'hip':round(max(0,min(1,1-h))*100,1),
            'groin':round(max(0,min(1,1-g))*100,1),'injury':round((1 if inj>0 else 0)*100,1),
            'rest':round(max(0,min(1,1-rest/7))*100,1)}
def build_seq(vals, sx):
    base=np.array([vals[f] for f in FEATURES])
    noise=np.array([20,0.05,0.03,0.03,0.1,0.3])
    seq=np.array([base+np.random.randn(len(FEATURES))*noise*(1-i/LOOKBACK) for i in range(LOOKBACK)])
    seq[-1]=base
    return sx.transform(seq)

# ── API ───────────────────────────────────────────────────────────────────────
@app.route('/health')
def health(): return jsonify({'status':'ok','models_loaded':len(model_store)})

@app.route('/metrics')
def get_metrics():
    return jsonify({'overall':GM,
        'per_athlete':[{'athlete_id':aid,**v['metrics'],'sequences':v['n_seq']} for aid,v in model_store.items()],
        'n_athletes':len(model_store)})

@app.route('/athletes')
def get_athletes():
    if full_df.empty: return jsonify([])
    out=[]
    for aid in sorted(full_df['athlete_id'].unique()):
        last=full_df[full_df['athlete_id']==aid].sort_values('date').iloc[-1]
        out.append({'id':int(aid),
            'workload_7d':round(float(last.get('workload_7d',300)),1),
            'acwr':round(float(last.get('acwr',1.0)),3),
            'hip_trend':round(float(last.get('hip_trend',0.7)),3),
            'groin_trend':round(float(last.get('groin_trend',0.65)),3),
            'injuries_30d':int(last.get('injuries_30d',0)),
            'rest_days_7d':round(float(last.get('rest_days_7d',2)),1),
            'has_model':aid in model_store})
    return jsonify(out)

@app.route('/predict', methods=['POST'])
def predict():
    d=request.get_json()
    w=float(d.get('workload_7d',300)); a=float(d.get('acwr',1.0))
    h=float(d.get('hip_trend',0.7));   g=float(d.get('groin_trend',0.65))
    inj=float(d.get('injuries_30d',0)); rest=float(d.get('rest_days_7d',2))
    aid=d.get('athlete_id')
    vals={'workload_7d':w,'acwr':a,'hip_trend':h,'groin_trend':g,'injuries_30d':inj,'rest_days_7d':rest}
    entry=model_store.get(aid) or (next(iter(model_store.values())) if model_store else None)
    if entry is None:
        return jsonify({'risk':round(formula(w,a,h,g,inj,rest)*100,1),'source':'formula','factors':factors(w,a,h,g,inj,rest)})
    seq=build_seq(vals,entry['scaler_X'])
    t=torch.tensor(seq,dtype=torch.float32).unsqueeze(0)
    entry['model'].eval()
    with torch.no_grad(): p=entry['model'](t).item()
    risk=float(np.clip(entry['scaler_y'].inverse_transform([[p]])[0][0]*100,0,100))
    return jsonify({'risk':round(risk,1),'source':'lstm','athlete':aid,'factors':factors(w,a,h,g,inj,rest)})

if __name__=='__main__':
    print("🚀 Open http://localhost:5000 in your browser\n")
    app.run(debug=False, port=5001, host='127.0.0.1')
