import { BrowserRouter, Routes, Route } from "react-router-dom";
import Nav from "./components/Nav";
import UploadCSV from "./pages/UploadCSV";
import Standings from "./pages/Standings";
import Rules from "./pages/Rules";

export default function App() {
  return (
    <BrowserRouter>
      <Nav />
      <Routes>
        <Route path="/" element={<div style={{padding:16}}><h2>Bienvenido</h2><p>Elegí una opción del menú.</p></div>} />
        <Route path="/upload" element={<UploadCSV />} />
        <Route path="/standings" element={<Standings />} />
        <Route path="/rules" element={<Rules />} />
      </Routes>
    </BrowserRouter>
  );
}