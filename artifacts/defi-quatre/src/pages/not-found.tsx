import { Link } from "wouter";
import { TopBar } from "@/components/brand";
import { tr } from "@/lib/i18n";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="ticket mx-auto mt-6 max-w-md p-6 text-center">
        <h1 className="font-display text-3xl font-extrabold">{tr("Page introuvable", "Page not found")}</h1>
        <Link href="/" className="btn-arcade mt-5 bg-primary text-primary-foreground">{tr("Retour à l’accueil", "Back to home")}</Link>
      </main>
    </div>
  );
}
