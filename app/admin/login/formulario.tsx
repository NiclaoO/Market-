"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function FormularioLogin() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro("");
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        router.replace("/admin/painel");
        router.refresh();
      } else {
        setErro(data.erro || "Falha no login.");
        setEnviando(false);
      }
    } catch {
      setErro("Erro de rede. Tente novamente.");
      setEnviando(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b0f14",
        padding: 16,
      }}
    >
      <form
        onSubmit={enviar}
        style={{
          background: "#12181f",
          border: "1px solid #26303c",
          borderRadius: 12,
          padding: 28,
          width: "100%",
          maxWidth: 360,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 4 }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#e8eef5" }}>
            Market Atlas
          </div>
          <div style={{ fontSize: 13, color: "#8b98a8" }}>
            Acesso ao painel administrativo
          </div>
        </div>

        <label style={{ fontSize: 13, color: "#aeb9c6", display: "grid", gap: 6 }}>
          Senha
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoFocus
            required
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid #34404d",
              background: "#0b0f14",
              color: "#e8eef5",
              fontSize: 15,
              outline: "none",
            }}
          />
        </label>

        {erro && (
          <div
            style={{
              fontSize: 13,
              color: "#ff8f8f",
              background: "#2a1517",
              border: "1px solid #5a2a2e",
              borderRadius: 8,
              padding: "8px 10px",
            }}
          >
            {erro}
          </div>
        )}

        <button
          type="submit"
          disabled={enviando}
          style={{
            padding: "11px 14px",
            borderRadius: 8,
            border: "none",
            background: enviando ? "#2b3a4c" : "#2563eb",
            color: "#fff",
            fontSize: 15,
            fontWeight: 700,
            cursor: enviando ? "default" : "pointer",
          }}
        >
          {enviando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}
