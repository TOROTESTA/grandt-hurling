import { useState } from "react";
import { apiGet } from "../lib/api";

export default function Standings() {
  const [date, setDate] = useState("");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    setError(""); setRows([]);
    if (!date) { setError("Elegí una fecha"); return; }
    try {
      const data = await apiGet(`/api/standings?week_date=${date}`);
      setRows(data);
    } catch (err) { setError(err.message); }
  }

  return (
    <div style={{padding:16}}>
      <h2>Standings por fecha</h2>
      <div style={{display:"flex",gap:8,alignItems:"center"}}>
        <input type="date" value={date} onChange={(e)=>setDate(e.target.value)} />
        <button onClick={load}>Ver</button>
      </div>
      {error && <p style={{color:"crimson"}}>Error: {error}</p>}
      <table style={{marginTop:16,borderCollapse:"collapse",minWidth:480}}>
        <thead>
          <tr>
            <th style={{borderBottom:"1px solid #ddd",textAlign:"left",padding:"8px"}}>#</th>
            <th style={{borderBottom:"1px solid #ddd",textAlign:"left",padding:"8px"}}>Equipo</th>
            <th style={{borderBottom:"1px solid #ddd",textAlign:"left",padding:"8px"}}>Manager</th>
            <th style={{borderBottom:"1px solid #ddd",textAlign:"right",padding:"8px"}}>Puntos</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r,i)=>(
            <tr key={r.team_id}>
              <td style={{borderBottom:"1px solid #f0f0f0",padding:"8px"}}>{i+1}</td>
              <td style={{borderBottom:"1px solid #f0f0f0",padding:"8px"}}>{r.name}</td>
              <td style={{borderBottom:"1px solid #f0f0f0",padding:"8px"}}>{r.display_name}</td>
              <td style={{borderBottom:"1px solid #f0f0f0",padding:"8px",textAlign:"right"}}>{r.points}</td>
            </tr>
          ))}
          {rows.length===0 && <tr><td colSpan={4} style={{padding:"8px"}}>Sin datos</td></tr>}
        </tbody>
      </table>
    </div>
  );
}