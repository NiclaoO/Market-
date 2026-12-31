import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

// Autenticação do admin: senha em env + sessão em cookie assinado
// com HMAC (não pode ser forjada sem o SESSION_SECRET).

export const SESSION_COOKIE = "ma_admin_sessao";
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias

function segredo(): string {
  const valor = process.env.SESSION_SECRET?.trim();
  if (!valor) {
    throw new Error("Configure SESSION_SECRET no .env (admin sem sessão).");
  }
  return valor;
}

function assinar(valor: string): string {
  return createHmac("sha256", segredo()).update(valor).digest("base64url");
}

export function criarSessao(): string {
  const exp = String(Date.now() + VALIDADE_MS);
  return `${exp}.${assinar(exp)}`;
}

export function verificarSessao(cookie: string | undefined): boolean {
  if (!cookie) return false;
  const ponto = cookie.indexOf(".");
  if (ponto <= 0) return false;

  const exp = cookie.slice(0, ponto);
  const assinatura = cookie.slice(ponto + 1);
  const esperado = assinar(exp);

  try {
    if (assinatura.length !== esperado.length) return false;
    if (!timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperado))) {
      return false;
    }
  } catch {
    return false;
  }

  const expira = Number(exp);
  return Number.isFinite(expira) && expira > Date.now();
}

// Comparação por hash pra não vazar o tamanho da senha no timing.
export function senhaCorreta(informada: string): boolean {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  const a = createHash("sha256").update(informada).digest();
  const b = createHash("sha256").update(real).digest();
  return timingSafeEqual(a, b);
}

// Lê o cookie da sessão a partir do header de uma Request.
export function sessaoDaRequisicao(request: Request): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  const trecho = header.match(
    new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`),
  );
  return trecho?.[1];
}

export function exigirSessao(request: Request): NextResponse | null {
  if (verificarSessao(sessaoDaRequisicao(request))) return null;
  return NextResponse.json(
    { ok: false, erro: "Não autorizado. Faça login." },
    { status: 401 },
  );
}
