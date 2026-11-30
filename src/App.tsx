import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import { Layout } from "./components/Layout";
import { StepUpProvider } from "./stepup";
import { EnlaceCorreo, Invitacion, Login, Olvide, Restablecer } from "./pages/Acceso";
import { Registro } from "./pages/Registro";
import { Completar } from "./pages/Completar";
import { Constancia } from "./pages/Constancia";
import { CondominioDetalle, Inicio } from "./pages/Condominios";
import { DetallePedido, ListaPedidos } from "./pages/Pedidos";
import { Seguridad } from "./pages/Seguridad";
import { WhatsApp } from "./pages/WhatsApp";
import { DetalleSolicitud, ListaSolicitudes, NuevaSolicitud } from "./pages/Solicitudes";

function Protegida() {
  const { cuenta, cargando, dosFA, constanciaPendiente } = useAuth();
  const { pathname } = useLocation();
  if (cargando) return <p className="vacio">Cargando…</p>;
  if (!cuenta) return <Navigate to="/login" replace />;
  if (dosFA === null) return <p className="vacio">Cargando…</p>;
  // Lo primero que se le pide a una cuenta es la verificacion en dos pasos; hasta
  // que la activa no ve nada mas (ni siquiera la informacion del condominio).
  // Asi ninguna captura se pierde a medias por tener que ir a activarla.
  if (!dosFA && pathname !== "/seguridad") {
    return <Navigate to="/seguridad" replace state={{ aviso: "Primero activa la verificación en dos pasos. Después te pediremos tu constancia de situación fiscal." }} />;
  }
  // Lo segundo: la constancia de situacion fiscal (solo las cuentas que se registraron solas). Hasta que la sube y,
  // si aplica, confirma que es el condominio que identificamos, no ve nada mas.
  // En /seguridad no se interviene: ahi se ven los codigos de recuperacion (una sola vez) y no deben desmontarse.
  if (dosFA && pathname !== "/seguridad") {
    if (constanciaPendiente === null) return <p className="vacio">Cargando…</p>;
    if (constanciaPendiente && pathname !== "/constancia") return <Navigate to="/constancia" replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <StepUpProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/olvide" element={<Olvide />} />
        <Route path="/invitacion" element={<Invitacion />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/restablecer" element={<Restablecer />} />
        <Route path="/verificar-correo" element={<EnlaceCorreo tipo="verificar-correo" />} />
        <Route path="/confirmar-correo-contacto" element={<EnlaceCorreo tipo="confirmar-correo-contacto" />} />
        <Route path="/revertir-correo-contacto" element={<EnlaceCorreo tipo="revertir-correo-contacto" />} />
        <Route path="/confirmar-correo-acceso" element={<EnlaceCorreo tipo="confirmar-correo-acceso" />} />
        <Route path="/revertir-correo-acceso" element={<EnlaceCorreo tipo="revertir-correo-acceso" />} />
        <Route element={<Protegida />}>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="condominios/:id" element={<CondominioDetalle />} />
            <Route path="condominios/:id/completar" element={<Completar />} />
            <Route path="solicitudes" element={<ListaSolicitudes />} />
            <Route path="solicitudes/nueva" element={<NuevaSolicitud />} />
            <Route path="solicitudes/:id" element={<DetalleSolicitud />} />
            <Route path="pedidos" element={<ListaPedidos />} />
            <Route path="pedidos/:numero" element={<DetallePedido />} />
            <Route path="whatsapp" element={<WhatsApp />} />
            <Route path="seguridad" element={<Seguridad />} />
            <Route path="constancia" element={<Constancia />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </StepUpProvider>
  );
}
