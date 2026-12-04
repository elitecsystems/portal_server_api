import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, textoError, type EstadoConstancia } from "../api";
import { useAuth } from "../auth";
import { Cargando, Errores, Exito, useCarga } from "../components/ui";

const MAX_BYTES = 5 * 1024 * 1024;

/** dd/mm/aaaa a partir de una fecha ISO (aaaa-mm-dd). */
const fecha = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "");

/** Constancia de Situacion Fiscal del SAT (emitida en los ultimos 3 meses) de una cuenta que se registro sola. OPCIONAL
 *  (decisiones/0172): ya no bloquea el acceso. Si la cuenta dijo ser
 *  cliente de antes y su RFC esta en la carga de clientes, aqui se le pregunta si es ese condominio; el nombre solo
 *  se ve en esta pantalla y mientras falte contestar. */
export function Constancia() {
  const { refrescarConstancia } = useAuth();
  const navegar = useNavigate();
  const { datos, error, cargando, poner } = useCarga(() => api.get<EstadoConstancia>("/constancia"), []);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  const subir = async (ev: FormEvent) => {
    ev.preventDefault();
    setErrorAccion(null);
    if (!archivo) return setErrorAccion("Elige el archivo PDF de tu constancia.");
    if (archivo.size > MAX_BYTES) return setErrorAccion("El archivo es demasiado grande (máximo 5 MB).");
    setTrabajando(true);
    try {
      poner(await api.subir<EstadoConstancia>("/constancia", "archivo", archivo));
      setArchivo(null);
      if (entrada.current) entrada.current.value = "";
      await refrescarConstancia();
    } catch (e) {
      setErrorAccion(textoError(e));
    } finally {
      setTrabajando(false);
    }
  };

  const contestar = async (confirmo: boolean) => {
    setErrorAccion(null);
    setTrabajando(true);
    try {
      poner(await api.post<EstadoConstancia>("/constancia/identidad", { confirmo }));
      await refrescarConstancia();
    } catch (e) {
      setErrorAccion(textoError(e));
    } finally {
      setTrabajando(false);
    }
  };

  const pendiente = datos?.identidad === "pendiente";

  return (
    <>
      <h1>Tu constancia de situación fiscal</h1>
      <Cargando error={error} cargando={cargando} />
      <Errores mensaje={errorAccion} />
      {datos && (
        <>
          {!datos.valida && (
            <section className="tarjeta">
              <h2>{datos.en_revision ? "Sube otro archivo" : "Tu constancia"}</h2>
              <p>
                Es <strong>opcional</strong>. Si la subes, la <strong>Constancia de Situación Fiscal</strong> del SAT (<strong>emitida en
                los últimos 3 meses</strong>) nos ayuda a ubicar tu condominio y a revisar tu solicitud más rápido. Si prefieres no
                subirla ahora, puedes hacerlo después: te la pediremos cuando pidas tu primera factura.
              </p>
              <p className="suave">
                Puedes descargarla en <strong>sat.gob.mx</strong> (Trámites, Constancia de situación fiscal) como PDF. Debe ser la
                del RFC con el que se factura tu condominio.
              </p>
              {datos.en_revision && (
                <div className="aviso ambar">
                  No pudimos leer tu archivo de forma automática. Una persona de Elitec lo revisará. Si prefieres, sube otro PDF.
                </div>
              )}
              <form onSubmit={subir}>
                <label className="campo">
                  <span>Archivo PDF (máximo 5 MB)</span>
                  <input
                    ref={entrada}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                    required
                  />
                </label>
                <div className="acciones">
                  <button type="button" className="secundario" onClick={() => navegar("/")}>Ahora no</button>
                  <button disabled={trabajando || !archivo}>{trabajando ? "Subiendo…" : "Subir constancia"}</button>
                </div>
              </form>
            </section>
          )}

          {datos.valida && (
            <section className="tarjeta">
              <h2>Esto es lo que leímos de tu constancia</h2>
              <dl>
                <dt className="suave">RFC</dt>
                <dd>{datos.rfc}</dd>
                <dt className="suave">Nombre o razón social</dt>
                <dd>{datos.razon_social}</dd>
                {datos.codigo_postal_fiscal && (
                  <>
                    <dt className="suave">Código postal fiscal</dt>
                    <dd>{datos.codigo_postal_fiscal}</dd>
                  </>
                )}
                {datos.regimenes.length > 0 && (
                  <>
                    <dt className="suave">Régimen fiscal</dt>
                    <dd>{datos.regimenes.join("; ")}</dd>
                  </>
                )}
                <dt className="suave">Fecha de emisión</dt>
                <dd>{fecha(datos.fecha_emision)}</dd>
              </dl>
              <p className="suave">¿Algo no coincide? Sube de nuevo una constancia actualizada.</p>
              <ReemplazarConstancia entrada={entrada} archivo={archivo} setArchivo={setArchivo} subir={subir} trabajando={trabajando} bloqueado={pendiente} />
            </section>
          )}

          {pendiente && (
            <section className="tarjeta">
              <div className="aviso ambar">
                Con el RFC de tu constancia identificamos a <strong>{datos.identificado}</strong>. ¿Confirmas que tu condominio es
                este?
              </div>
              <div className="acciones">
                <button className="secundario" disabled={trabajando} onClick={() => navegar("/")}>Responder después</button>
                <button className="secundario" disabled={trabajando} onClick={() => void contestar(false)}>No, no es mi condominio</button>
                <button disabled={trabajando} onClick={() => void contestar(true)}>Sí, es mi condominio</button>
              </div>
            </section>
          )}
          {datos.identidad === "confirmada" && <Exito mensaje="Gracias: quedó confirmado que tu condominio es el que identificamos." />}
          {datos.identidad === "negada" && (
            <div className="aviso ambar">Entendido. Una persona de Elitec revisará tu solicitud para ubicar tu condominio.</div>
          )}

          {datos.subida && !pendiente && (
            <div className="acciones">
              <button onClick={() => navegar("/")}>Continuar</button>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Subir otra constancia cuando ya hay una valida (por si algo se leyo mal). Plegado para no estorbar. */
function ReemplazarConstancia({
  entrada, archivo, setArchivo, subir, trabajando, bloqueado,
}: {
  entrada: React.RefObject<HTMLInputElement>;
  archivo: File | null;
  setArchivo: (f: File | null) => void;
  subir: (ev: FormEvent) => Promise<void>;
  trabajando: boolean;
  bloqueado: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  if (bloqueado) return null;
  if (!abierto) return <button className="secundario" onClick={() => setAbierto(true)}>Subir otra constancia</button>;
  return (
    <form onSubmit={subir}>
      <label className="campo">
        <span>Archivo PDF (máximo 5 MB)</span>
        <input ref={entrada} type="file" accept="application/pdf,.pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} required />
      </label>
      <div className="acciones">
        <button disabled={trabajando || !archivo}>{trabajando ? "Subiendo…" : "Subir constancia"}</button>
      </div>
    </form>
  );
}
