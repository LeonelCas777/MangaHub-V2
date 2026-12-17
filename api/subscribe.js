const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Límite de intentos por IP (en memoria: protege dentro de una misma instancia
// serverless. Para un límite global usar Upstash/Vercel KV o Cloudflare Turnstile).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map();

function isRateLimited(ip) {
  const now = Date.now();

  if (attempts.size > 5000) {
    for (const [key, entry] of attempts) {
      if (now - entry.start > WINDOW_MS) attempts.delete(key);
    }
  }

  const entry = attempts.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    attempts.set(ip, { start: now, count: 1 });
    return false;
  }

  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (raw || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
}

// Acepta solicitudes que vengan del propio sitio (o sin Origin, p. ej. herramientas de prueba).
function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function getSiteUrl() {
  const raw = process.env.SITE_URL || "https://kuroganestore.com";
  return (raw.startsWith("http") ? raw : `https://${raw}`).replace(/\/+$/, "");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      message: "Método no permitido.",
    });
  }

  if (!isSameOrigin(req)) {
    return res.status(403).json({
      message: "Solicitud no permitida.",
    });
  }

  if (isRateLimited(getClientIp(req))) {
    res.setHeader("Retry-After", String(WINDOW_MS / 1000));
    return res.status(429).json({
      message: "Demasiados intentos. Probá nuevamente en unos minutos.",
    });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};

  // Honeypot: los bots completan este campo oculto; respondemos "ok" sin registrar nada.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return res.status(200).json({
      message: "Email registrado correctamente.",
    });
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({
      message: "Ingresá una dirección de email válida.",
    });
  }

  const apiKey = process.env.BREVO_API_KEY;
  const listId = Number(process.env.BREVO_LIST_ID);

  if (!apiKey || !Number.isInteger(listId) || listId <= 0) {
    console.error("Falta configurar BREVO_API_KEY o BREVO_LIST_ID.");
    return res.status(500).json({
      message: "El formulario no está disponible por el momento.",
    });
  }

  // Doble opt-in: Brevo envía un correo de confirmación y recién agrega el
  // contacto a la lista cuando hace clic en el enlace.
  const templateId = Number(process.env.BREVO_DOI_TEMPLATE_ID);
  const useDoubleOptIn = Number.isInteger(templateId) && templateId > 0;

  if (!useDoubleOptIn) {
    console.warn(
      "BREVO_DOI_TEMPLATE_ID no configurado: el alta se hace SIN confirmación por correo."
    );
  }

  try {
    const brevoResponse = await fetch(
      useDoubleOptIn
        ? "https://api.brevo.com/v3/contacts/doubleOptinConfirmation"
        : "https://api.brevo.com/v3/contacts",
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify(
          useDoubleOptIn
            ? {
                email,
                includeListIds: [listId],
                templateId,
                redirectionUrl: getSiteUrl() + "/confirmado.html",
              }
            : { email, listIds: [listId], updateEnabled: true }
        ),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!brevoResponse.ok) {
      // Se registra solo el estado: el cuerpo de la respuesta puede contener el email.
      console.error("Brevo rechazó el registro. Estado:", brevoResponse.status);

      return res.status(502).json({
        message: "No pudimos registrar tu email. Intentá nuevamente más tarde.",
      });
    }

    return res.status(200).json({
      message: useDoubleOptIn
        ? "Te enviamos un correo para confirmar tu suscripción. Revisá tu bandeja de entrada y la carpeta de spam."
        : "Email registrado correctamente.",
      pendingConfirmation: useDoubleOptIn,
    });
  } catch (error) {
    console.error("Error al conectar con Brevo:", error?.name || "desconocido");

    return res.status(502).json({
      message: "No pudimos conectar con el servicio. Intentá nuevamente más tarde.",
    });
  }
}
