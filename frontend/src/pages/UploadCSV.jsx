import { useState } from "react";
import { apiPostForm } from "../lib/api";

export default function UploadCSV() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError(""); setResult(null);
    if (!file) { setError("Elegí un archivo .csv"); return; }
    const fd = new FormData();
    fd.append("file", file, "performances.csv");
    try {
      const r = await apiPostForm("/api/admin/upload-csv", fd);
      setResult(r);
    } catch (err) { setError(err.message); }
  }

  return (
    <div style={{padding:16}}>
      <h2>Upload CSV (performances)</h2>
      <p>Columnas: <code>player_id, match_date, tries, conversions, tackles, yellow_cards, motm</code></p>
      <form onSubmit={handleSubmit} style={{display:"grid",gap:12,maxWidth:480}}>
        <input type="file" accept=".csv" onChange={(e)=>setFile(e.target.files?.[0] || null)} />
        <button type="submit">Subir</button>
      </form>
      {error && <p style={{color:"crimson"}}>Error: {error}</p>}
      {result && <pre style={{background:"#f6f6f6",padding:12,marginTop:12}}>{JSON.stringify(result,null,2)}</pre>}
    </div>
  );
}