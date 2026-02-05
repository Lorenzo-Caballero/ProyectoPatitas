import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import AperturaDeCaja from "./pages/AperturaDeCaja";
import CierreDeCaja from "./pages/CierreDeCaja";
import Balance from "./pages/Balance";
import Billeteras from "./pages/Billeteras";
import './styles/chatgpt-dark.css'; // 👈 Tema oscuro estilo ChatGPT
import ProyectoPatitas from "./pages/ProyectoPatitas";

const AppGames = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<ProyectoPatitas endpoint="https://gestoradmin.store/patitas.php?recurso=patitas" />} />
        <Route path="/cerrar-caja" element={<CierreDeCaja />} />
        <Route path="/balance" element={<Balance />} />
        <Route path="/billeteras" element={<Billeteras />} />
        {/* Fallback para rutas desconocidas */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
};

export default AppGames;
