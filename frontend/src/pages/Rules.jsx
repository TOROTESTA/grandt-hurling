import { useEffect, useState } from "react";

const DEFAULT_RULES = { score_rules: { try:5, conversion:2, tackle:0.5, yellow_card:-1, motm:3 } };

export default function Rules() {
  const [json, setJson] = useState("");

  useEffect(()=>{
    const saved = localStorage.getItem("rules-json");
    setJson(saved || JSON.stringify(DEFAULT_RULES, null, 2));
  },[]);

  function saveLocal() {
    try {
      JSON.parse(json);
      localStorage.setItem("rules-json", json);
      alert("Guardado local. Luego lo enviaremos a /api/config.");
    } catch { alert("JSON inválido"); }
  }

  return (
    <div style={{padding:16}}>
      <h2>Rules (borrador)</h2>
      <textarea rows={18} style={{width:"100%",maxWidth:720}} value={json} onChange={(e)=>setJson(e.target.value)} />
      <div style={{marginTop:12}}><button onClick={saveLocal}>Guardar local</button></div>
    </div>
  );
}