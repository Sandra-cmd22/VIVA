import { FormEvent, useEffect, useMemo, useState } from "react";
import { Icon } from "../Icon";
import { createHomeBoost, fetchHomeBoostPackages } from "../api/homeBoosts";
import type { HomeBannerBoost, HomeBoostPackage } from "../types/homeBoost";

export function HomeBoostModal({
  open,
  onClose,
  establishmentName,
  onActivated,
}: {
  open: boolean;
  onClose: () => void;
  establishmentName: string;
  onActivated: (boost: HomeBannerBoost) => void;
}) {
  const [packages, setPackages] = useState<HomeBoostPackage[]>([]);
  const [days, setDays] = useState(3);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchHomeBoostPackages()
      .then(({ packages: pkgs }) => {
        setPackages(pkgs);
        if (pkgs[0]) setDays(pkgs[0].days);
      })
      .catch(() => setPackages([]));
  }, [open]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selected = useMemo(
    () => packages.find((p) => p.days === days) ?? packages[0],
    [packages, days],
  );

  if (!open) return null;

  const onPickFile = (picked: File | undefined) => {
    if (!picked) return;
    setError(null);
    const okType = /image\/(jpeg|jpg|png|webp)/i.test(picked.type);
    if (!okType) {
      setError("Use JPG, PNG ou WebP.");
      return;
    }
    if (picked.size > 3 * 1024 * 1024) {
      setError("Imagem acima de 3 MB.");
      return;
    }
    setFile(picked);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !selected) {
      setError("Selecione um pacote e envie a imagem do banner.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { boost } = await createHomeBoost({ days: selected.days, banner: file });
      onActivated(boost);
      onClose();
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível ativar o impulsionamento.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-overlay home-boost-overlay" role="dialog" aria-modal="true" aria-labelledby="home-boost-title">
      <div className="auth-modal home-boost-modal">
        <button type="button" className="auth-close" aria-label="Fechar" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
        <h2 id="home-boost-title">Impulsionar banner da Home</h2>
        <p className="home-boost-lead">
          Destaque <strong>{establishmentName}</strong> no carrossel principal. Pagamento simulado para testes.
        </p>

        <form className="home-boost-form" onSubmit={(e) => void submit(e)}>
          <fieldset className="home-boost-packages">
            <legend>Pacote</legend>
            <div className="home-boost-package-grid">
              {packages.map((pkg) => (
                <label
                  key={pkg.days}
                  className={`home-boost-package${days === pkg.days ? " is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="boost-days"
                    value={pkg.days}
                    checked={days === pkg.days}
                    onChange={() => setDays(pkg.days)}
                  />
                  <span className="home-boost-package-days">{pkg.days} dias</span>
                  <span className="home-boost-package-price">{pkg.priceLabel}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="home-boost-upload">
            <b>Imagem do banner</b>
            <p className="home-boost-hint">
              Proporção <strong>16:9</strong> (ex.: 1600×900 px ou mín. 1200×675 px). Mantenha logos e textos
              no centro — evite encostar nas bordas. JPG, PNG ou WebP até 3 MB.
            </p>
            <label className="outline-button home-boost-file-btn">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(ev) => onPickFile(ev.target.files?.[0])}
              />
              Escolher imagem
            </label>
            {previewUrl && (
              <div className="home-boost-preview">
                <img src={previewUrl} alt="" className="home-boost-preview-img" />
              </div>
            )}
          </div>

          {error && <p className="auth-error home-boost-error">{error}</p>}

          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? "Ativando…" : "Ativar impulsionamento (Teste / Marcar como pago)"}
          </button>
        </form>
      </div>
    </div>
  );
}