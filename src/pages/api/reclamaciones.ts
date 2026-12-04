import type { APIRoute } from 'astro';
import { site } from '@/lib/site';

export const prerender = false;

// ─────────────────────────────────────────────────────────────────
// Libro de Reclamaciones Virtual — Ley 29571 / D.S. 011-2011-PCM
// Email sending via Resend API (RESEND_API_KEY)
// ─────────────────────────────────────────────────────────────────

const FROM_ADDR = 'info@nunaterraperu.com';
const FROM_NAME = 'Nuna Terra Perú';
const NOTIFY_TO = ['info@nunaterraperu.com', site.legal.email];

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface ResendEmail {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
}

async function getResendApiKey(): Promise<string | undefined> {
  try {
    const { env } = (await import('cloudflare:workers')) as { env: Record<string, string | undefined> };
    if (env?.RESEND_API_KEY) return env.RESEND_API_KEY;
  } catch {
    // not running under the Cloudflare Workers runtime
  }
  return import.meta.env.RESEND_API_KEY;
}

async function sendViaResend(apiKey: string, email: ResendEmail): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `${FROM_NAME} <${FROM_ADDR}>`,
      to: Array.isArray(email.to) ? email.to : [email.to],
      subject: email.subject,
      html: email.html,
      ...(email.replyTo ? { reply_to: [email.replyTo] } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Resend ${res.status}: ${detail}`);
  }
}

// ─────────────────────────────────────────────────────────────────
// Data
// ─────────────────────────────────────────────────────────────────

interface Hoja {
  number: string;
  dateLabel: string;
  full_name: string;
  doc_type: string;
  doc_number: string;
  address: string;
  phone: string;
  email: string;
  is_minor: boolean;
  guardian_name: string;
  guardian_doc_type: string;
  guardian_doc_number: string;
  good_type: string;
  amount: string;
  good_description: string;
  claim_type: string;
  detail: string;
  request: string;
}

const DOC_TYPES = ['DNI', 'CE', 'Pasaporte'];
const GOOD_TYPES = ['Producto', 'Servicio'];
const CLAIM_TYPES = ['Reclamo', 'Queja'];

const str = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);

function buildNumber(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  // Lima time (UTC-5, no DST)
  const lima = new Date(now.getTime() - 5 * 3600_000);
  const ymd = `${lima.getUTCFullYear()}${p(lima.getUTCMonth() + 1)}${p(lima.getUTCDate())}`;
  const hms = `${p(lima.getUTCHours())}${p(lima.getUTCMinutes())}${p(lima.getUTCSeconds())}`;
  const rnd = String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  return `NTP-${lima.getUTCFullYear()}-${ymd}-${hms}${rnd}`;
}

function dateLabel(now: Date): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(now);
}

function validate(body: Record<string, unknown>): { hoja?: Omit<Hoja, 'number' | 'dateLabel'>; error?: string } {
  const isMinor = body.is_minor === true || body.is_minor === 'true' || body.is_minor === 'on';
  const h = {
    full_name: str(body.full_name, 200),
    doc_type: str(body.doc_type, 20),
    doc_number: str(body.doc_number, 30),
    address: str(body.address, 300),
    phone: str(body.phone, 40),
    email: str(body.email, 200),
    is_minor: isMinor,
    guardian_name: str(body.guardian_name, 200),
    guardian_doc_type: str(body.guardian_doc_type, 20),
    guardian_doc_number: str(body.guardian_doc_number, 30),
    good_type: str(body.good_type, 20),
    amount: str(body.amount, 40),
    good_description: str(body.good_description, 2000),
    claim_type: str(body.claim_type, 20),
    detail: str(body.detail, 4000),
    request: str(body.request, 4000),
  };

  if (!h.full_name || !h.doc_number || !h.address || !h.phone || !h.email) {
    return { error: 'Completa todos los datos del consumidor.' };
  }
  if (!DOC_TYPES.includes(h.doc_type)) return { error: 'Tipo de documento no válido.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(h.email)) return { error: 'Correo electrónico no válido.' };
  if (!GOOD_TYPES.includes(h.good_type)) return { error: 'Indica si se trata de un producto o servicio.' };
  if (!h.good_description) return { error: 'Describe el bien contratado.' };
  if (h.amount && !/^\d+([.,]\d{1,2})?$/.test(h.amount)) return { error: 'Monto reclamado no válido.' };
  if (!CLAIM_TYPES.includes(h.claim_type)) return { error: 'Indica si es un reclamo o una queja.' };
  if (!h.detail || !h.request) return { error: 'Completa el detalle y el pedido del consumidor.' };
  if (isMinor && (!h.guardian_name || !h.guardian_doc_number || !DOC_TYPES.includes(h.guardian_doc_type))) {
    return { error: 'Completa los datos del padre, madre o apoderado.' };
  }
  if (!(body.accept === true || body.accept === 'true' || body.accept === 'on')) {
    return { error: 'Debes aceptar la política de privacidad y la declaración.' };
  }
  return { hoja: h };
}

// ─────────────────────────────────────────────────────────────────
// Email templates
// ─────────────────────────────────────────────────────────────────

function hojaHtml(h: Hoja, opts: { heading: string; eyebrow: string; intro?: string; showNotice: boolean }): string {
  const L = site.legal;
  const row = (label: string, val: unknown) =>
    val
      ? `<tr>
           <td style="padding:8px 12px;font-weight:600;color:#5A3E2B;white-space:nowrap;vertical-align:top;border-bottom:1px solid #f0e9df">${label}</td>
           <td style="padding:8px 12px;border-bottom:1px solid #f0e9df;white-space:pre-wrap">${escapeHtml(val)}</td>
         </tr>`
      : '';
  const section = (title: string, rows: string) =>
    `<p style="margin:22px 0 6px;font-size:.74rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#2F5D50">${title}</p>
     <table style="width:100%;border-collapse:collapse;font-size:.9rem">${rows}</table>`;

  return `<!doctype html><html lang="es"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f1e7;font-family:'Helvetica Neue',Arial,sans-serif;color:#252525">
<div style="max-width:620px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(37,37,37,.1)">
  <div style="background:#5A3E2B;padding:28px 32px">
    <p style="margin:0;color:rgba(247,241,231,.7);font-size:.78rem;letter-spacing:.12em;text-transform:uppercase">${escapeHtml(opts.eyebrow)}</p>
    <h1 style="margin:6px 0 0;color:#F7F1E7;font-size:1.45rem;font-weight:700">${escapeHtml(opts.heading)}</h1>
    <p style="margin:10px 0 0;color:#D8B982;font-size:.95rem;font-weight:700;letter-spacing:.04em">Hoja de Reclamación N.º ${escapeHtml(h.number)}</p>
  </div>
  <div style="padding:24px 32px">
    ${opts.intro ? `<p style="margin:0 0 8px;font-size:.95rem;line-height:1.7;color:rgba(37,37,37,.8)">${opts.intro}</p>` : ''}
    ${section('Libro de Reclamaciones — Proveedor', [
      row('Razón social', L.businessName),
      row('Nombre comercial', L.tradeName),
      row('RUC', L.ruc),
      row('Dirección', L.address),
      row('Fecha', h.dateLabel),
    ].join(''))}
    ${section('1. Consumidor reclamante', [
      row('Nombre completo', h.full_name),
      row('Documento', `${h.doc_type} ${h.doc_number}`),
      row('Domicilio', h.address),
      row('Teléfono', h.phone),
      row('Correo', h.email),
      h.is_minor ? row('Menor de edad', 'Sí') : '',
      h.is_minor ? row('Padre/madre/apoderado', h.guardian_name) : '',
      h.is_minor ? row('Doc. apoderado', `${h.guardian_doc_type} ${h.guardian_doc_number}`) : '',
    ].join(''))}
    ${section('2. Bien contratado', [
      row('Tipo', h.good_type),
      row('Monto reclamado', h.amount ? `S/ ${h.amount}` : ''),
      row('Descripción', h.good_description),
    ].join(''))}
    ${section('3. Detalle de la reclamación', [
      row('Tipo', h.claim_type),
      row('Detalle', h.detail),
      row('Pedido del consumidor', h.request),
    ].join(''))}
    ${opts.showNotice ? `
    <div style="background:#f7f1e7;border-radius:12px;padding:16px 20px;margin-top:26px">
      <p style="margin:0 0 6px;font-size:.78rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#5A3E2B">Plazo de respuesta</p>
      <p style="margin:0;font-size:.88rem;line-height:1.6;color:rgba(37,37,37,.8)">
        El proveedor deberá dar respuesta al reclamo o queja en un plazo no mayor a <strong>quince (15) días hábiles</strong>, contados desde su recepción.
        La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.
      </p>
    </div>` : ''}
  </div>
  <div style="padding:14px 32px;background:#faf8f4;border-top:1px solid #f0e9df;text-align:center">
    <p style="margin:0;font-size:.72rem;color:rgba(37,37,37,.45)">
      ${escapeHtml(L.businessName)} · RUC ${escapeHtml(L.ruc)} · ${escapeHtml(L.address)}<br>
      <a href="https://nunaterraperu.com" style="color:#2F5D50;text-decoration:none">nunaterraperu.com</a>
    </p>
  </div>
</div>
</body></html>`;
}

// ─────────────────────────────────────────────────────────────────
// POST /api/reclamaciones
// ─────────────────────────────────────────────────────────────────

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { hoja, error } = validate(body ?? {});
    if (!hoja) return json({ ok: false, message: error }, 400);

    const now = new Date();
    const full: Hoja = { ...hoja, number: buildNumber(now), dateLabel: dateLabel(now) };

    const apiKey = await getResendApiKey();
    if (!apiKey) {
      console.error('[reclamaciones] RESEND_API_KEY not configured — email not sent.');
      return json({ ok: false, message: 'No se pudo registrar la hoja de reclamación.' }, 500);
    }

    // Company copy is required: it is the legal record of the claim
    try {
      await sendViaResend(apiKey, {
        to: [...new Set(NOTIFY_TO)],
        subject: `[Libro de Reclamaciones] ${full.claim_type} ${full.number} — ${full.full_name}`,
        html: hojaHtml(full, {
          eyebrow: 'Libro de Reclamaciones Virtual',
          heading: `Nuevo ${full.claim_type.toLowerCase()} registrado`,
          showNotice: true,
        }),
        replyTo: full.email,
      });
    } catch (err) {
      console.error('[reclamaciones] Company email failed:', err);
      return json({ ok: false, message: 'No se pudo registrar la hoja de reclamación.' }, 500);
    }

    // Consumer copy is also mandatory by regulation; failure is logged but claim is already recorded
    let copySent = true;
    try {
      await sendViaResend(apiKey, {
        to: full.email,
        subject: `Copia de tu Hoja de Reclamación ${full.number} — Nuna Terra Perú`,
        html: hojaHtml(full, {
          eyebrow: 'Nuna Terra Perú',
          heading: 'Recibimos tu hoja de reclamación',
          intro: `Hola <strong>${escapeHtml(full.full_name)}</strong>, esta es la copia de tu hoja de reclamación. Conserva el número para cualquier seguimiento.`,
          showNotice: true,
        }),
      });
    } catch (err) {
      copySent = false;
      console.error('[reclamaciones] Consumer copy failed:', err);
    }

    return json({ ok: true, number: full.number, copySent });
  } catch (err) {
    console.error('[reclamaciones] Unexpected error:', err);
    return json({ ok: false, message: 'No se pudo registrar la hoja de reclamación.' }, 500);
  }
};
