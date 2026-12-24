import { useEffect, useMemo, useState } from "react";
import { Download, MessageCircle, Share2 } from "lucide-react";
import { challengeLink } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { scoreImage, shareText, whatsappLink, type ScoreCard } from "@/lib/share";

export function ScoreShare({ card }: { card: ScoreCard }) {
  // Ready before the tap: phones only open the share sheet right after a gesture.
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const id = JSON.stringify(card);
  const text = shareText(card), link = useMemo(() => challengeLink(card.settings, card.total, card.nickname), [id]);
  useEffect(() => {
    let url = "", gone = false;
    void scoreImage(card).then((blob) => {
      if (!blob || gone) return;
      url = URL.createObjectURL(blob);
      setFile({ file: new File([blob], "defi-quatre.png", { type: "image/png" }), url });
    });
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [id]);

  const share = async () => {
    const files = file && navigator.canShare?.({ files: [file.file] }) ? [file.file] : undefined;
    try { await navigator.share({ text: `${text}\n${link}`, files }); }
    catch (err) { if ((err as Error).name !== "AbortError") window.open(whatsappLink(text, link), "_blank", "noopener"); }
  };
  return (
    <section className="ticket flex flex-col items-center gap-4 p-5 sm:flex-row" data-testid="section-share">
      {file ? <img src={file.url} alt={tr("Image de votre score, prête à partager", "Picture of your score, ready to share")} data-testid="img-score" className="w-40 rounded-2xl border-2 border-foreground" /> : <div className="aspect-square w-40 animate-pulse rounded-2xl bg-muted" />}
      <div className="flex-1 text-center sm:text-left">
        <h3 className="font-display text-2xl font-extrabold">{tr("Défiez vos amis", "Challenge your friends")}</h3>
        <p className="text-sm text-muted-foreground">{tr("Le lien ouvre un tournoi avec les mêmes jeux et votre score à battre.", "The link opens a tournament with the same games and your score to beat.")}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
          {"share" in navigator && <button data-testid="button-share-score" onClick={share} className="btn-arcade bg-primary py-2 text-sm text-primary-foreground"><Share2 size={16} /> {tr("Partager l’image", "Share the picture")}</button>}
          <a data-testid="link-whatsapp" href={whatsappLink(text, link)} target="_blank" rel="noopener noreferrer" className="btn-arcade bg-[#128c4b] py-2 text-sm text-white"><MessageCircle size={16} /> WhatsApp</a>
          {file && <a data-testid="link-download-score" href={file.url} download="defi-quatre.png" className="btn-arcade bg-card py-2 text-sm"><Download size={16} /> Image</a>}
        </div>
      </div>
    </section>
  );
}
