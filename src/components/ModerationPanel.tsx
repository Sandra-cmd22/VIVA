import { useCallback, useEffect, useState } from "react";
import { fetchModerationEvents, moderateEvent } from "../api/admin";
import { EventImage } from "./EventImage";
import { Icon } from "../Icon";
import type { EventItem } from "../types/event";

type ModerationPanelProps = {
  back: () => void;
  open: (event: EventItem) => void;
};

export function ModerationPanel({ back, open }: ModerationPanelProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { events: list } = await fetchModerationEvents("pending_approval");
      setEvents(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar fila.");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const approve = async (id: string) => {
    setBusyId(id);
    try {
      await moderateEvent(id, "approve");
      setEvents((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao aprovar.");
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async () => {
    if (!rejectId) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setError("Informe o motivo da rejeição.");
      return;
    }
    setBusyId(rejectId);
    setError(null);
    try {
      await moderateEvent(rejectId, "reject", reason);
      setEvents((prev) => prev.filter((e) => e.id !== rejectId));
      setRejectId(null);
      setRejectReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao rejeitar.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="shell moderation-page">
      <button type="button" className="text-link moderation-back" onClick={back}>
        <Icon name="arrow" size={16} /> Voltar
      </button>
      <header className="moderation-head">
        <span className="overline">ADMINISTRAÇÃO</span>
        <h1>Moderação de eventos</h1>
        <p>Eventos aguardando aprovação antes de aparecer na listagem pública.</p>
      </header>
      {error && <p className="form-error moderation-error">{error}</p>}
      {loading ? (
        <p className="demo-note">Carregando fila…</p>
      ) : events.length === 0 ? (
        <p className="demo-note">Nenhum evento pendente no momento.</p>
      ) : (
        <ul className="moderation-list">
          {events.map((e) => (
            <li className="moderation-card" key={e.id}>
              <button type="button" className="moderation-card-preview" onClick={() => open(e)}>
                <EventImage image={e.image} imageUrl={e.imageUrl} />
              </button>
              <div className="moderation-card-body">
                <b>{e.title}</b>
                <small>
                  {e.category} · {e.day} {e.time} · {e.place}
                </small>
                <small>Organizador: {e.organizer}</small>
                <div className="moderation-actions">
                  <button
                    type="button"
                    className="primary-button"
                    disabled={busyId === e.id}
                    onClick={() => void approve(e.id)}
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    className="outline-button"
                    disabled={busyId === e.id}
                    onClick={() => {
                      setRejectId(e.id);
                      setRejectReason("");
                      setError(null);
                    }}
                  >
                    Rejeitar
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {rejectId && (
        <div className="auth-overlay" role="dialog" aria-modal="true">
          <div className="auth-modal moderation-reject-modal">
            <h2>Rejeitar evento</h2>
            <p>O criador verá o motivo no painel.</p>
            <label>
              Motivo *
              <textarea
                rows={4}
                value={rejectReason}
                onChange={(ev) => setRejectReason(ev.target.value)}
                placeholder="Explique o que precisa ser ajustado."
              />
            </label>
            <div className="moderation-reject-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setRejectId(null);
                  setRejectReason("");
                }}
              >
                Cancelar
              </button>
              <button type="button" className="primary-button" onClick={() => void submitReject()}>
                Confirmar rejeição
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}