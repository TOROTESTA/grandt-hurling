import { Link, NavLink } from "react-router-dom";

export default function Nav() {
  const link = ({ isActive }) =>
    "px-3 py-2 rounded " + (isActive ? "bg-gray-200" : "hover:bg-gray-100");

  return (
    <nav style={{display:"flex",gap:12,alignItems:"center",padding:12,borderBottom:"1px solid #eee"}}>
      <Link to="/" style={{fontWeight:700}}>Gran DT Hurling</Link>
      <NavLink to="/upload" className={link}>Upload CSV</NavLink>
      <NavLink to="/standings" className={link}>Standings</NavLink>
      <NavLink to="/rules" className={link}>Rules</NavLink>
    </nav>
  );
}