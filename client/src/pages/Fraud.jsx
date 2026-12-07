import { useState } from "react";
import { api, usePoll, timeAgo } from "../api.js";
import { toast } from "../components/Toast.jsx";

export default function Fraud() {
  const [list, setList] = useState([]);
  const [check, setCheck] = useState("");
  const [result, setResult] = useState(null);
  const [report, setReport] = useState({ phone: "", reason: "" });
  const load = () => api.blacklist().then(setList).catch(() => {});
  usePoll(load, 5000);

  async function doCheck(e) {
    e.preventDefault();
    try { setResult(await api.checkPhone(check.trim())); } catch (err) { toast(err.message, "error"); }
  }
  async function doReport(e) {
    e.preventDefault();
    try { await api.report(report.phone, report.reason); setReport({ phone: "", reason: "" }); load(); toast("Reported to the ModBot fraud network 🛡️"); }
    catch (err) { toast(err.message, "error"); }
  }

  return (
    <div>
      <div className="page-head"><h1>Fraud Shield</h1><span className="muted">Shared blacklist – one seller reports a fake buyer, every ModBot shop is protected</span></div>
      <div className="grid-2">
        <form className="panel" onSubmit={doCheck}>
          <h3>🔎 Check a phone number</h3>
          <div className="form-row"><input value={check} onChange={(e) => setCheck(e.target.value)} placeholder="01XXXXXXXXX" /><button className="primary">Check</button></div>
          {result && (
            <div className={`check-result ${result.reports ? "bad" : "good"}`}>
              {result.reports ? `⚠️ ${result.reports} report(s) on ${result.phone} – ask for advance payment` : `✅ No reports on ${result.phone}`}
            </div>
          )}
        </form>
        <form className="panel" onSubmit={doReport}>
          <h3>🚩 Report a fake buyer</h3>
          <div className="form-row">
            <input value={report.phone} onChange={(e) => setReport({ ...report, phone: e.target.value })} placeholder="01XXXXXXXXX" />
            <input value={report.reason} onChange={(e) => setReport({ ...report, reason: e.target.value })} placeholder="Reason (e.g. refused parcel)" />
            <button className="danger">Report</button>
          </div>
        </form>
      </div>
      <div className="panel">
        <h3>Network blacklist ({list.length} numbers)</h3>
        <table>
          <thead><tr><th>Phone</th><th>Reports</th><th>Shops</th><th>Reasons</th><th>Last report</th><th></th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.phone}>
                <td><b>{b.phone}</b></td>
                <td><span className={`risk ${b.reports >= 2 ? "high" : "medium"}`}>{b.reports}</span></td>
                <td>{b.shops}</td>
                <td><small>{b.reasons.join(" · ")}</small></td>
                <td><small>{timeAgo(b.last)}</small></td>
                <td>{b.mine.length > 0 && <button className="small ghost" onClick={async () => { await api.unreport(b.phone); load(); }}>Remove my report</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
