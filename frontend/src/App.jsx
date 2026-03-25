import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import { api, setAuthToken } from "./api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
});

const statusBadge = (status) => {
  if (status === "fraud") return "🔴 Fraud";
  if (status === "suspicious") return "🟡 Suspicious";
  return "🟢 Safe";
};

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  });
  const [view, setView] = useState("live");
  const [transactions, setTransactions] = useState([]);
  const [analytics, setAnalytics] = useState({ summary: { total: 0, fraud: 0, suspicious: 0, totalAmount: 0 }, byHour: [], byLocation: [] });
  const [alerts, setAlerts] = useState([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "merchant" });
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [txnForm, setTxnForm] = useState({
    txnId: `TXN-${Date.now()}`,
    sender: "user_001",
    receiver: "merchant_abc",
    amount: 900,
    location: { lat: 12.9716, lng: 77.5946 },
    deviceId: "android-001",
    ipAddress: "192.168.0.10"
  });
  const [error, setError] = useState("");

  const socket = useMemo(() => io(SOCKET_URL, { autoConnect: false }), []);

  useEffect(() => {
    setAuthToken(token);
    if (token && user) {
      socket.connect();
      socket.emit("join-role", user.role);

      socket.on("transaction-feed", (data) => {
        setTransactions((prev) => [data, ...prev].slice(0, 200));
      });

      socket.on("fraud-alert", (alert) => {
        setAlerts((prev) => [alert, ...prev].slice(0, 50));
      });

      fetchData();
    }

    return () => {
      socket.off("transaction-feed");
      socket.off("fraud-alert");
      socket.disconnect();
    };
  }, [token, user]);

  const fetchData = async () => {
    try {
      const [txnRes, analyticsRes] = await Promise.all([
        api.get("/transactions"),
        api.get("/transactions/analytics")
      ]);
      setTransactions(txnRes.data.transactions || []);
      setAnalytics(analyticsRes.data || analytics);
    } catch (e) {
      setError(e.response?.data?.message || "Failed to load dashboard data");
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    try {
      const res = await api.post("/auth/register", form);
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setError("");
    } catch (e) {
      setError(e.response?.data?.message || "Registration failed");
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    try {
      const res = await api.post("/auth/login", loginForm);
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setError("");
    } catch (e) {
      setError(e.response?.data?.message || "Login failed");
    }
  };

  const handleLogout = () => {
    setToken("");
    setUser(null);
    setTransactions([]);
    setAlerts([]);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setAuthToken("");
  };

  const submitTransaction = async (event) => {
    event.preventDefault();
    try {
      const payload = {
        ...txnForm,
        amount: Number(txnForm.amount),
        location: {
          lat: Number(txnForm.location.lat),
          lng: Number(txnForm.location.lng)
        }
      };
      await api.post("/transactions/ingest", payload);
      setTxnForm({ ...txnForm, txnId: `TXN-${Date.now()}` });
      fetchData();
    } catch (e) {
      setError(e.response?.data?.message || "Transaction ingestion failed");
    }
  };

  const downloadReport = async () => {
    const response = await api.get("/reports/fraud", { responseType: "blob" });
    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fraud-report-${new Date().toISOString().slice(0, 10)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fraudBreakdown = [
    { name: "Fraud", value: analytics.summary.fraud, color: "#ef4444" },
    { name: "Suspicious", value: analytics.summary.suspicious, color: "#f59e0b" },
    {
      name: "Safe",
      value: Math.max(analytics.summary.total - analytics.summary.fraud - analytics.summary.suspicious, 0),
      color: "#22c55e"
    }
  ];

  if (!token || !user) {
    return (
      <div className="auth-container">
        <h1>FraudShield</h1>
        <p>Merchant & Bank Admin Fraud Monitoring</p>
        {error ? <p className="error">{error}</p> : null}
        <div className="auth-grid">
          <form onSubmit={handleRegister} className="card">
            <h2>Register</h2>
            <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <input placeholder="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="merchant">Merchant</option>
              <option value="admin">Bank Admin</option>
            </select>
            <button type="submit">Create Account</button>
          </form>

          <form onSubmit={handleLogin} className="card">
            <h2>Login</h2>
            <input placeholder="Email" type="email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} required />
            <input placeholder="Password" type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} required />
            <button type="submit">Login</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <header>
        <div>
          <h1>FraudShield Dashboard</h1>
          <p>Role: {user.role === "admin" ? "Bank Admin" : "Merchant"}</p>
        </div>
        <div className="actions">
          <button onClick={fetchData}>Refresh</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <nav>
        <button onClick={() => setView("live")}>Live Feed</button>
        <button onClick={() => setView("analytics")}>Analytics</button>
        <button onClick={() => setView("reports")}>Fraud Reports</button>
        <button onClick={() => setView("map")}>Map View</button>
      </nav>

      {error ? <p className="error">{error}</p> : null}

      {view === "live" ? (
        <section className="panel-grid">
          <div className="card">
            <h2>Ingest Transaction</h2>
            <form className="txn-form" onSubmit={submitTransaction}>
              <input value={txnForm.txnId} onChange={(e) => setTxnForm({ ...txnForm, txnId: e.target.value })} placeholder="TXN ID" required />
              <input value={txnForm.sender} onChange={(e) => setTxnForm({ ...txnForm, sender: e.target.value })} placeholder="Sender" required />
              <input value={txnForm.receiver} onChange={(e) => setTxnForm({ ...txnForm, receiver: e.target.value })} placeholder="Receiver" required />
              <input type="number" value={txnForm.amount} onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })} placeholder="Amount" required />
              <input value={txnForm.location.lat} onChange={(e) => setTxnForm({ ...txnForm, location: { ...txnForm.location, lat: e.target.value } })} placeholder="Lat" required />
              <input value={txnForm.location.lng} onChange={(e) => setTxnForm({ ...txnForm, location: { ...txnForm.location, lng: e.target.value } })} placeholder="Lng" required />
              <input value={txnForm.deviceId} onChange={(e) => setTxnForm({ ...txnForm, deviceId: e.target.value })} placeholder="Device ID" required />
              <input value={txnForm.ipAddress} onChange={(e) => setTxnForm({ ...txnForm, ipAddress: e.target.value })} placeholder="IP Address" required />
              <button type="submit">Submit Transaction</button>
            </form>
          </div>

          <div className="card">
            <h2>Live Alerts</h2>
            <ul className="list">
              {alerts.map((alert) => (
                <li key={`${alert.id}-${alert.timestamp}`}>
                  <b>{alert.message}</b>
                  <div>{new Date(alert.timestamp).toLocaleString()}</div>
                </li>
              ))}
              {alerts.length === 0 ? <li>No active alerts</li> : null}
            </ul>
          </div>

          <div className="card full-width">
            <h2>Transactions</h2>
            <ul className="list">
              {transactions.map((tx) => (
                <li key={tx._id}>
                  <div>
                    <b>{tx.txnId}</b> | ₹{tx.amount} | {tx.sender} → {tx.receiver}
                  </div>
                  <div>
                    {statusBadge(tx.status)} | Score {(tx.fraudScore * 100).toFixed(1)}% | {new Date(tx.timestamp).toLocaleString()}
                  </div>
                </li>
              ))}
              {transactions.length === 0 ? <li>No transactions yet</li> : null}
            </ul>
          </div>
        </section>
      ) : null}

      {view === "analytics" ? (
        <section className="panel-grid">
          <div className="card">
            <h2>Summary</h2>
            <p>Total: {analytics.summary.total}</p>
            <p>Fraud: {analytics.summary.fraud}</p>
            <p>Suspicious: {analytics.summary.suspicious}</p>
            <p>Amount: ₹{analytics.summary.totalAmount?.toFixed?.(2) || 0}</p>
          </div>
          <div className="card">
            <h2>Fraud Split</h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={fraudBreakdown} dataKey="value" nameKey="name" outerRadius={90}>
                  {fraudBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="card full-width">
            <h2>Fraud by Hour</h2>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={analytics.byHour}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="_id" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="fraud" fill="#ef4444" />
                <Bar dataKey="total" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      ) : null}

      {view === "reports" ? (
        <section className="panel-grid">
          <div className="card">
            <h2>Fraud Reports</h2>
            <p>Download merchant/admin fraud report as PDF.</p>
            <button onClick={downloadReport}>Download PDF</button>
          </div>
        </section>
      ) : null}

      {view === "map" ? (
        <section className="panel-grid">
          <div className="card full-width">
            <h2>Fraud Hotspots</h2>
            <MapContainer center={[20.5937, 78.9629]} zoom={4} style={{ height: "420px", width: "100%" }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {analytics.byLocation.map((point, index) => (
                <Marker key={index} position={[point._id.lat, point._id.lng]}>
                  <Popup>
                    Fraud Count: {point.count}
                    <br />
                    Lat: {point._id.lat}, Lng: {point._id.lng}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default App;
