"use client";
import { useState, useEffect } from "react";
import { Fingerprint, Trash2 } from "lucide-react";
import { authClient } from "../lib/auth-client";

export function Access({ settings = false, google, invite, fail }) {
  const [working, setWorking] = useState(false);
  const [keys, setKeys] = useState([]);
  const [linked, setLinked] = useState(false);
  const [notice, setNotice] = useState("");
  async function refresh() {
    const result = await authClient.passkey.listUserPasskeys();
    if (result.data) setKeys(result.data);
    if (google) {
      const providers = await authClient.listAccounts();
      setLinked(providers.data?.some((p) => p.providerId === "google"));
    }
  }
  useEffect(() => {
    if (settings)
      refresh().catch(() =>
        fail("No se pudieron consultar los métodos de acceso."),
      );
  }, [settings]);
  async function run(fn) {
    setWorking(true);
    fail("");
    setNotice("");
    try {
      await fn();
    } catch {
      fail(
        "No se pudo completar el acceso. Intenta de nuevo o usa tu contraseña.",
      );
    } finally {
      setWorking(false);
    }
  }
  const useKey = () =>
    run(async () => {
      if (!window.PublicKeyCredential) {
        fail(
          "Este navegador no admite llaves de acceso. Prueba en Safari o Chrome.",
        );
        return;
      }
      const result = settings
        ? await authClient.passkey.addPasskey({ name: "Punto de Oro" })
        : await authClient.signIn.passkey();
      if (result.error || !result.data) throw Error();
      if (!settings) {
        location.reload();
        return;
      }
      setNotice("Llave de acceso activada.");
      await refresh();
    });
  const useGoogle = () =>
    run(async () => {
      if (invite) sessionStorage.setItem("padelInvite", invite);
      else sessionStorage.removeItem("padelInvite");
      const options = {
        provider: "google",
        callbackURL: location.pathname + location.search,
        errorCallbackURL: "/?acceso=error",
      };
      const result = settings
        ? await authClient.linkSocial(options)
        : await authClient.signIn.social(options);
      if (result.error) throw Error();
    });
  return (
    <div className="access">
      {google && !linked && (
        <button
          type="button"
          className="outline"
          disabled={working}
          onClick={useGoogle}
        >
          {settings ? "Vincular Google" : "Continuar con Google"}
        </button>
      )}
      {linked && <small>Google vinculado</small>}
      {!invite && (
        <button
          type="button"
          className="outline"
          disabled={working}
          onClick={useKey}
        >
          <Fingerprint />
          {settings ? "Agregar llave de acceso" : "Usar llave de acceso"}
        </button>
      )}
      {settings && (
        <small>
          Usa la huella, el rostro o el PIN de tu dispositivo para entrar sin
          escribir la contraseña.
        </small>
      )}
      {keys.map((key, i) => (
        <button
          type="button"
          key={key.id}
          className="text"
          disabled={working}
          onClick={() =>
            run(async () => {
              if (!confirm("¿Eliminar esta llave de acceso?")) return;
              const result = await authClient.passkey.deletePasskey({
                id: key.id,
              });
              if (result.error) throw Error();
              await refresh();
            })
          }
        >
          <Trash2 />
          Eliminar llave {i + 1} ·{" "}
          {new Date(key.createdAt).toLocaleDateString("es-AR")}
        </button>
      ))}
      {notice && <small role="status">{notice}</small>}
    </div>
  );
}
