import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  criarSessao,
  senhaCorreta,
} from "../../../../lib/admin-auth";

// Limite de tentativas: 5 por IP a cada 10 min (anti brute-force).
const TENTATIVAS = new Map<string, { n: number; janela: number }>();
const MAX_TENTATIVAS = 5;
const JANELA_MS = 10 * 60 * 1000;

function ipDaRequisicao(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "desconhecido"
  );
}

function bloqueado(ip: string): boolean {
  const reg = TENTATIVAS.get(ip);
  if (!reg) return false;
  if (Date.now() - reg.janela > JANELA_MS) {
    TENTATIVAS.delete(ip);
    return false;
  }
  return reg.n >= MAX_TENTATIVAS;
}

function registrarTentativa(ip: string): void {
  const reg = TENTATIVAS.get(ip);
  if (!reg || Date.now() - reg.janela > JANELA_MS) {
    TENTATIVAS.set(ip, { n: 1, janela: Date.now() });
  } else {
    reg.n += 1;
  }
}

export async function POST(request: Request) {
  const ip = ipDaRequisicao(request);

  if (bloqueado(ip)) {
    return NextResponse.json(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429 },
    );
  }

  let senha = "";
  try {
    const corpo = await request.json();
    senha = typeof corpo?.senha === "string" ? corpo.senha : "";
  } catch {
    return NextResponse.json(
      { ok: false, erro: "Requisição inválida." },
      { status: 400 },
    );
  }

  if (!senhaCorreta(senha)) {
    registrarTentativa(ip);
    return NextResponse.json(
      { ok: false, erro: "Senha incorreta." },
      { status: 401 },
    );
  }

  TENTATIVAS.delete(ip);

  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.set(SESSION_COOKIE, criarSessao(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return resposta;
}
