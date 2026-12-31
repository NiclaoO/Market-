import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verificarSessao } from "../../../lib/admin-auth";
import FormularioLogin from "./formulario";

export const metadata = {
  title: "Login · Market Atlas",
  robots: { index: false, follow: false },
};

export default async function PaginaLogin() {
  const store = await cookies();
  if (verificarSessao(store.get(SESSION_COOKIE)?.value)) {
    redirect("/admin/painel");
  }
  return <FormularioLogin />;
}
