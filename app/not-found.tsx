import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0a0f1a] px-4 text-center text-white">
      <p className="text-7xl font-black text-yellow-400">404</p>
      <h1 className="mt-4 text-2xl font-extrabold">Página não encontrada</h1>
      <p className="mt-2 text-gray-400">
        O endereço não existe ou a notícia foi removida.
      </p>
      <Link
        href="/"
        className="mt-6 bg-yellow-400 px-6 py-3 text-sm font-bold uppercase text-black transition-colors hover:bg-yellow-500"
      >
        Voltar para a home
      </Link>
    </main>
  );
}
