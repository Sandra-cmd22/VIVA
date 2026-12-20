import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { GoogleSignInButton } from "./components/GoogleSignInButton";
import { EventImage } from "./components/EventImage";
import { CoverCropModal } from "./components/CoverCropModal";
import { EventBannerPromoteModal } from "./components/EventBannerPromoteModal";
import { HomeBoostModal } from "./components/HomeBoostModal";
import { HomeSpotlightCarousel } from "./components/HomeSpotlightCarousel";
import { EventLocationMap } from "./components/EventLocationMap";
import { EventsMap } from "./components/EventsMap";
import { PUBLISH_MAP_DEFAULT, PublishLocationMap } from "./components/PublishLocationMap";
import { Icon, type IconName } from "./Icon";
import { buildMapsUrl } from "./lib/maps";
import { shareEventLink } from "./lib/shareEvent";
import type { RegisterInput } from "./api/auth";
import { fetchCreator } from "./api/creators";
import { ApiError, getToken } from "./api/client";
import { createEvent, fetchMyEvents, updateEvent } from "./api/events";
import { EMPTY_PUBLISH_FORM, publishFormFromEvent } from "./lib/publishDraft";
import { markEventGoing } from "./api/going";
import { saveEvent } from "./api/saved";
import { useAuth } from "./hooks/useAuth";
import { loadEventById, useEvents } from "./hooks/useEvents";
import { GOING_CHANGED_EVENT, useEventGoing, useGoingEventIds } from "./hooks/useEventGoing";
import { useReminderNotifications } from "./hooks/useReminderNotifications";
import { useSavedEvents } from "./hooks/useSavedEvents";
import {
  ensureNotificationsForUser,
  ensureNotificationsPreferenceMessage,
  NOTIFICATIONS_PREF_KEY,
  setNotificationsPreference,
  syncPushSubscriptionWithServer,
  removePushSubscriptionFromServer,
  notificationsPreferenceOn,
  getNotificationPermission,
} from "./lib/pwaNotifications";
import { ModerationPanel } from "./components/ModerationPanel";
import { geocodeSearch } from "./lib/geocode";
import { isValidHttpUrl, normalizeHttpUrl } from "./lib/httpUrl";
import { eventMatchesQuery } from "./lib/search";
import { useEstablishmentSearch, useEstablishments } from "./hooks/useEstablishments";
import { useHomeBoosts } from "./hooks/useHomeBoosts";
import { fetchMyHomeBannerBoosts } from "./api/homeBoosts";
import type { HomeBannerBoost } from "./types/homeBoost";
import type { EstablishmentListItem } from "./types/establishment";
import type { CreatorProfile as CreatorProfileData } from "./types/creator";
import type { EventItem } from "./types/event";
import type { ApiUser, UserRole } from "./types/user";

type Page =
  | "welcome"
  | "home"
  | "explore"
  | "agenda"
  | "public"
  | "publish"
  | "dashboard"
  | "plans"
  | "profile"
  | "creator"
  | "details"
  | "moderation";

const categories = [
  ["Shows e música", "music"],
  ["Festas", "sparkles"],
  ["Corridas e esportes", "activity"],
  ["Cultura e saraus", "book"],
  ["Encontros e lazer", "users"],
  ["Gastronomia", "utensils"],
  ["Inaugurações", "store"],
  ["Eventos da Prefeitura", "building"],
  ["Saúde e campanhas", "heart"],
  ["Feiras e exposições", "tent"],
  ["Cursos e oficinas", "graduation"],
  ["Eventos comunitários", "hand"],
] as const;

const navItems = [
  ["home", "Início", "home"],
  ["explore", "Explorar", "compass"],
  ["agenda", "Agenda", "calendar"],
  ["publish", "Publicar", "plus"],
  ["profile", "Perfil", "user"],
] as const;

function Chip({
  children,
  active,
  onClick,
  green,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  green?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`chip ${active ? "chip-active" : ""} ${green ? "chip-green" : ""}`}
    >
      {children}
    </button>
  );
}

function VivaLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`viva-logo ${inverse ? "viva-logo-inverse" : ""}`} aria-label="VIVA">
      <span>VIV</span>
      <span>A</span>
    </span>
  );
}

function HeroScreen({ onExplore }: { onExplore: () => void }) {
  return (
    <main className="welcome-hero">
      <header className="welcome-header">
        <div className="welcome-logo">
          <VivaLogo inverse />
        </div>
        <span>Limoeiro do Norte · CE</span>
      </header>
      <div className="welcome-content">
        <span className="welcome-eyebrow">SUA CIDADE ACONTECE AQUI</span>
        <h1 className="welcome-title">
          <span>TUDO EM UM SÓ</span>
          <strong>LUGAR</strong>
        </h1>
        <p>Descubra eventos, experiências e programações perto de você.</p>
      </div>
      <button className="welcome-cta" onClick={onExplore}>
        <span>Explorar eventos</span>
        <span className="welcome-cta-icon">
          <img src="/assets/5703c.svg" alt="" width="27" height="27" />
          <Icon name="arrow" size={14} />
        </span>
      </button>
    </main>
  );
}

function Header({
  page,
  go,
  query,
  setQuery,
  role,
  avatarUrl,
}: {
  page: Page;
  go: (p: Page) => void;
  query: string;
  setQuery: (s: string) => void;
  role: UserRole;
  avatarUrl?: string | null;
}) {
  const [cityOpen, setCityOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const notificationsOn = localStorage.getItem(NOTIFICATIONS_PREF_KEY) !== "off";
  const showHeaderSearch = page === "home" || page === "explore";
  return (
    <header
      className={`topbar ${showHeaderSearch ? "" : "topbar--no-search"}`.trim()}
    >
      <div className="shell topbar-inner">
        <button
          className="brand topbar-brand"
          onClick={() => go("home")}
          aria-label="Ir para o início"
        >
          <VivaLogo />
        </button>
        <div className="mobile-header-top">
          <button
            className={`avatar-button mobile-header-avatar ${role !== "visitor" ? "authenticated" : ""}`}
            onClick={() => go("profile")}
            aria-label={role === "visitor" ? "Entrar na conta" : "Abrir perfil"}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="avatar-button-photo" />
            ) : (
              <Icon name="user" size={19} />
            )}
          </button>
          <div className="location-wrap mobile-header-location">
            <button
              className="location location--mobile-city"
              type="button"
              onClick={() => setCityOpen(!cityOpen)}
            >
              <span className="location-main">
                <span className="location-pin">
                  <Icon name="pin" size={14} />
                </span>
                <b title="Limoeiro do Norte, CE">Limoeiro do Norte</b>
                <Icon name="chevronDown" size={14} className="location-caret" />
              </span>
            </button>
            {cityOpen && (
              <div className="city-popover">
                <b>Escolha sua cidade</b>
                <button type="button" onClick={() => setCityOpen(false)}>
                  <Icon name="check" size={16} /> Limoeiro do Norte — CE
                </button>
                <button type="button" disabled>
                  Russas — CE <small>Em breve</small>
                </button>
                <button type="button" disabled>
                  Morada Nova — CE <small>Em breve</small>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="mobile-header-bell"
            aria-label="Notificações"
            onClick={() => go("profile")}
          >
            <Icon name="bell" size={20} />
            {notificationsOn && <span className="mobile-header-bell-dot" aria-hidden />}
          </button>
        </div>
        <div className="location-wrap topbar-location-desktop">
          <button className="location" type="button" onClick={() => setCityOpen(!cityOpen)}>
            <span className="location-pin">
              <Icon name="pin" size={16} />
            </span>
            <span>
              <b>Limoeiro do Norte</b>
              <small>CE · Alterar cidade</small>
            </span>
            <Icon name="chevron" size={15} />
          </button>
          {cityOpen && (
            <div className="city-popover city-popover-desktop">
              <b>Escolha sua cidade</b>
              <button type="button" onClick={() => setCityOpen(false)}>
                <Icon name="check" size={16} /> Limoeiro do Norte — CE
              </button>
              <button type="button" disabled>
                Russas — CE <small>Em breve</small>
              </button>
              <button type="button" disabled>
                Morada Nova — CE <small>Em breve</small>
              </button>
            </div>
          )}
        </div>
        <nav className="desktop-nav" aria-label="Navegação principal">
          <button className={page === "explore" || page === "home" ? "active" : ""} onClick={() => go("explore")}>
            Explorar
          </button>
          <button className={page === "public" ? "active" : ""} onClick={() => go("public")}>
            Agenda Pública
          </button>
        </nav>
        {showHeaderSearch && (
          <div className="mobile-header-search">
            <Icon name="search" size={18} />
            <input
              aria-label="Buscar eventos"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  go("explore");
                }
              }}
              placeholder="Buscar eventos"
            />
            <button
              type="button"
              className="mobile-header-filter"
              onClick={() => go("explore")}
              aria-label="Abrir explorar e filtros"
            >
              <Icon name="sliders" size={18} />
            </button>
          </div>
        )}
        <div className="top-actions topbar-actions-desktop">
          {showHeaderSearch && (
            <div className={`top-search-wrap ${desktopSearchOpen ? "is-open" : ""}`.trim()}>
              <button
                type="button"
                className="icon-button top-search-compact-toggle"
                aria-label="Abrir busca"
                aria-expanded={desktopSearchOpen}
                onClick={() => setDesktopSearchOpen((open) => !open)}
              >
                <Icon name="search" size={18} />
              </button>
              <div className="top-search">
                <Icon name="search" size={18} />
                <input
                  aria-label="Pesquisar"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      go("explore");
                    }
                  }}
                  onBlur={(e) => {
                    if (!e.currentTarget.closest(".top-search-wrap")?.contains(e.relatedTarget as Node)) {
                      setDesktopSearchOpen(false);
                    }
                  }}
                  placeholder="Pesquisar eventos"
                />
              </div>
            </div>
          )}
          <button
            className="icon-button hide-mobile"
            type="button"
            onClick={() => go("explore")}
            aria-label="Abrir filtros"
          >
            <Icon name="sliders" />
          </button>
          <button
            className={`avatar-button topbar-avatar-desktop ${role !== "visitor" ? "authenticated" : ""}`}
            type="button"
            onClick={() => go("profile")}
            aria-label={role === "visitor" ? "Entrar na conta" : "Abrir perfil"}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="avatar-button-photo" />
            ) : (
              <Icon name="user" size={19} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

function AuthModal({
  onClose,
  onLogin,
  onRegister,
  onGoogleLogin,
}: {
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (input: RegisterInput) => Promise<void>;
  onGoogleLogin: (credential: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<"choice" | "signup" | "login" | "professional">("choice");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finishGoogle = async (credential: string) => {
    setError(null);
    setBusy(true);
    try {
      await onGoogleLogin(credential);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível entrar com Google");
    } finally {
      setBusy(false);
    }
  };

  const validateForm = (): string | null => {
    const mail = email.trim().toLowerCase();
    if (mode !== "login" && !name.trim()) {
      return mode === "professional"
        ? "Informe o nome do estabelecimento."
        : "Informe seu nome.";
    }
    if (!mail) return "Informe o e-mail.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return "E-mail inválido.";
    if (!password) return "Informe a senha.";
    if (password.length < 6) return "A senha precisa ter pelo menos 6 caracteres.";
    if (mode === "professional" && !category.trim()) return "Selecione uma categoria.";
    return null;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        await onLogin(email.trim().toLowerCase(), password);
      } else if (mode === "professional") {
        await onRegister({
          role: "professional",
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          businessName: name.trim(),
          category,
        });
      } else {
        await onRegister({
          role: "user",
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível continuar");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="auth-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button type="button" className="auth-close" onClick={onClose} aria-label="Fechar">
          <Icon name="close" size={18} />
        </button>
        {mode !== "choice" && (
          <button type="button" className="auth-back" onClick={() => setMode("choice")}>
            <Icon name="chevron" size={16} /> Voltar
          </button>
        )}
        <span className="auth-symbol">
          <Icon name={mode === "professional" ? "building" : "user"} size={22} />
        </span>
        {mode === "choice" ? (
          <>
            <h2 id="auth-title">Crie sua conta gratuita</h2>
            <p>
              Visitantes exploram livremente. Uma conta é necessária apenas para salvar eventos e
              publicar.
            </p>
            <button type="button" className="auth-option primary" onClick={() => setMode("signup")}>
              <span>
                <Icon name="user" size={19} />
              </span>
              <div>
                <b>Criar conta gratuita</b>
                <small>Salvar eventos e publicações comunitárias</small>
              </div>
              <Icon name="arrow" size={17} />
            </button>
            <button type="button" className="auth-option" onClick={() => setMode("login")}>
              <span>
                <Icon name="check" size={19} />
              </span>
              <div>
                <b>Já tenho uma conta</b>
                <small>Entrar com e-mail e senha</small>
              </div>
              <Icon name="arrow" size={17} />
            </button>
            <button type="button" className="auth-option" onClick={() => setMode("professional")}>
              <span>
                <Icon name="building" size={19} />
              </span>
              <div>
                <b>Criar perfil profissional</b>
                <small>Para estabelecimentos e organizadores</small>
              </div>
              <Icon name="arrow" size={17} />
            </button>
            <p className="auth-divider" role="presentation">
              <span>ou</span>
            </p>
            <GoogleSignInButton
              disabled={busy}
              onCredential={finishGoogle}
              onError={() => setError("Não foi possível abrir o login do Google")}
            />
          </>
        ) : (
          <>
            <h2 id="auth-title">
              {mode === "signup"
                ? "Cadastre-se no VIVA"
                : mode === "login"
                  ? "Entre na sua conta"
                  : "Perfil profissional"}
            </h2>
            <p>
              {mode === "professional"
                ? "Crie primeiro sua conta e identifique seu estabelecimento ou organização."
                : mode === "login"
                  ? "Use os dados da sua conta para continuar."
                  : "Leva menos de um minuto. Você poderá editar seus dados depois."}
            </p>
            {mode !== "professional" && (
              <>
                <GoogleSignInButton
                  disabled={busy}
                  onCredential={finishGoogle}
                  onError={() => setError("Não foi possível abrir o login do Google")}
                />
                <p className="auth-divider" role="presentation">
                  <span>ou use e-mail</span>
                </p>
              </>
            )}
            <form className="auth-form" onSubmit={submit} noValidate>
              {mode !== "login" && (
                <label>
                  {mode === "professional" ? "Nome do estabelecimento" : "Seu nome"}
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={mode === "professional" ? "Ex.: Casa de Saberes" : "Nome completo"}
                  />
                </label>
              )}
              <label>
                E-mail
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                />
              </label>
              <label>
                Senha
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                />
              </label>
              {mode === "professional" && (
                <label>
                  Categoria
                  <select required value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="" disabled>
                      Selecione
                    </option>
                    <option>Restaurante ou bar</option>
                    <option>Casa de eventos</option>
                    <option>Organizador</option>
                    <option>Instituição cultural</option>
                    <option>Órgão público</option>
                  </select>
                </label>
              )}
              {error && (
                <p className="auth-form-error" role="alert">
                  {error}
                </p>
              )}
              <button className="primary-button" type="submit" disabled={busy}>
                {mode === "login" ? "Entrar" : "Criar conta"} <Icon name="arrow" size={17} />
              </button>
            </form>
          </>
        )}
        {error && mode === "choice" && (
          <p className="auth-form-error" role="alert">
            {error}
          </p>
        )}
        <small className="auth-disclaimer">
          Seus dados são usados só para login e publicações no VIVA.
        </small>
      </div>
    </div>
  );
}

function MobileNav({ page, go }: { page: Page; go: (p: Page) => void }) {
  return (
    <nav className="mobile-nav">
      {navItems.map(([id, label, icon]) => {
        const active = page === id;
        return (
          <button
            key={id}
            className={`${active ? "active" : ""} ${id === "publish" ? "publish-nav" : ""}`}
            onClick={() => go(id)}
          >
            <span>
              <Icon
                name={icon}
                size={id === "publish" ? 24 : 22}
                weight={active ? "bold" : "linear"}
                strokeWidth={active ? 1.8 : 1.75}
              />
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}

function SectionTitle({
  title,
  subtitle,
  onAll,
}: {
  title: string;
  subtitle?: string;
  onAll?: () => void;
}) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {onAll && (
        <button type="button" className="section-title-link" onClick={onAll}>
          Ver todos
        </button>
      )}
    </div>
  );
}

function cardDateParts(day: string) {
  const [dayNum = "", monthRaw = ""] = day.trim().split(/\s+/);
  const month =
    monthRaw.length >= 3
      ? `${monthRaw.charAt(0)}${monthRaw.slice(1, 3).toLowerCase()}`
      : monthRaw;
  return { dayNum, month };
}

function titleCasePt(value: string) {
  if (!value) return value;
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function eventDateGroupLabel(event: EventItem) {
  const normalized = event.date.trim().toUpperCase();
  if (normalized === "HOJE") return "Hoje";
  if (normalized === "AMANHÃ" || normalized === "AMANHA") return "Amanhã";
  return event.day
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, (char) => char.toUpperCase());
}

function groupEventsByDate(events: EventItem[]) {
  const order: string[] = [];
  const groups = new Map<string, EventItem[]>();
  for (const event of events) {
    const label = eventDateGroupLabel(event);
    if (!groups.has(label)) {
      order.push(label);
      groups.set(label, []);
    }
    groups.get(label)!.push(event);
  }
  return order.map((label) => ({ label, events: groups.get(label)! }));
}

function formatCardMeta(event: EventItem) {
  const datePart = eventDateGroupLabel(event);
  return `${datePart}, ${event.time} · ${event.place}`;
}

function PriceTicket({ price }: { price: string }) {
  if (price === "Gratuito") return null;
  return (
    <span className="price-tag price-tag--ticket">
      <Icon name="ticket" size={13} weight="bold" className="price-tag-icon" />
      <span className="price-tag-value">{price}</span>
    </span>
  );
}

function EventCard({
  event,
  onOpen,
  compact,
  variant = "classic",
}: {
  event: EventItem;
  onOpen: () => void;
  compact?: boolean;
  variant?: "classic" | "feed";
}) {
  const { dayNum, month } = cardDateParts(event.day);
  const priced = event.price !== "Gratuito";
  const isFeed = variant === "feed";

  const openCard = () => onOpen();

  if (isFeed) {
    const whenLine = `${eventDateGroupLabel(event)} · ${event.time}`;
    return (
      <article
        className="event-ticket"
        onClick={openCard}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openCard();
          }
        }}
        role="button"
        tabIndex={0}
      >
        <div className="event-ticket__body">
          <p className="event-ticket__when">{whenLine}</p>
          <h3 className="event-ticket__title" title={event.title}>
            {event.title}
          </h3>
          <p className="event-ticket__venue">{event.place}</p>
          <div className="event-ticket__foot">
            {priced ? (
              <span className="event-ticket__price">
                <Icon name="ticket" size={14} weight="bold" />
                <span>{event.price}</span>
              </span>
            ) : (
              <span className="event-ticket__price event-ticket__price--free">
                <Icon name="ticket" size={14} weight="bold" />
                <span>Gratuito</span>
              </span>
            )}
          </div>
        </div>
        <div className="event-ticket__perforation" aria-hidden />
        <div className="event-ticket__stub">
          <div className="event-ticket__thumb">
            <EventImage image={event.image} imageUrl={event.imageUrl} />
          </div>
          <span className="event-ticket__stub-label">{event.category}</span>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`event-card ${compact ? "compact" : ""} ${priced ? "event-card--priced" : ""}`}
    >
      <PriceTicket price={event.price} />
      <div className="card-image-wrap" onClick={onOpen}>
        <EventImage image={event.image} imageUrl={event.imageUrl} />
        <div className="card-date-badge">
          <span className="card-date-badge-month">{month}</span>
          <span className="card-date-badge-day">{dayNum}</span>
        </div>
      </div>
      <div className="card-body">
        <div className="card-copy">
          <span className="eyebrow" title={event.category}>
            {event.category}
          </span>
          <h3 onClick={onOpen} title={event.title}>
            {event.title}
          </h3>
          <p>
            <Icon name="clock" size={14} /> {event.date.toLowerCase()} · {event.time}
          </p>
          <p>
            <Icon name="pin" size={14} /> {event.place}
          </p>
          {!compact && (
            <button type="button" className="text-link" onClick={onOpen}>
              Ver detalhes <Icon name="arrow" size={15} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function FeaturedCard({ event, onOpen }: { event: EventItem; onOpen: () => void }) {
  return (
    <article className="featured-card" onClick={onOpen}>
      <EventImage image={event.image} imageUrl={event.imageUrl} />
      <div className="featured-shade" />
      <div className="featured-top">
        <span className="featured-ribbon">
          {event.sponsored ? "Patrocinado" : "Destaque VIVA"}
        </span>
        <PriceTicket price={event.price} />
      </div>
      <div className="featured-copy">
        <span>{event.category}</span>
        <h3>{event.title}</h3>
        <p>
          <Icon name="calendar" size={15} /> {event.day} · {event.time}
        </p>
        <p>
          <Icon name="pin" size={15} /> {event.place}
        </p>
      </div>
    </article>
  );
}

function Home({
  events,
  homeBoosts,
  matchedEstablishments,
  establishmentsLoading,
  go,
  open,
  onOpenEstablishment,
  onOpenBoostCreator,
  query,
  setQuery,
}: {
  events: EventItem[];
  homeBoosts: HomeBannerBoost[];
  matchedEstablishments: EstablishmentListItem[];
  establishmentsLoading?: boolean;
  go: (p: Page) => void;
  open: (e: EventItem) => void;
  onOpenEstablishment: (id: string) => void;
  onOpenBoostCreator: (id: string) => void;
  query: string;
  setQuery: (s: string) => void;
}) {
  const [category, setCategory] = useState("");
  const searching = query.trim().length > 0;
  const filtered = events.filter((e) => {
    if (!eventMatchesQuery(e, query)) return false;
    if (category && e.category !== category) return false;
    return true;
  });
  const hasSearchResults = matchedEstablishments.length > 0 || filtered.length > 0;
  return (
    <>
      <div className="home-hero">
        <section className="home-intro shell">
          <div className="hero-search">
            <Icon name="search" size={21} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Procure eventos, lugares ou atividades..."
            />
            <button type="button" onClick={() => go("explore")}>
              <Icon name="sliders" size={18} />
              <span>Filtros</span>
            </button>
          </div>
          {!searching && (
            <HomeSpotlightCarousel
              className="home-hero-spotlight"
              events={events}
              boosts={homeBoosts}
              onOpen={open}
              onOpenBoost={onOpenBoostCreator}
            />
          )}
        </section>
      </div>

      <main className="shell home-content">
        {!searching && (
          <section>
            <SectionTitle title="Explore por categoria" onAll={() => go("explore")} />
            <div className="category-row">
              {categories.map(([name, icon]) => (
                <button
                  key={name}
                  type="button"
                  className={`category-card ${category === name ? "active" : ""}`}
                  onClick={() => setCategory(category === name ? "" : name)}
                >
                  <span className="category-pill-icon">
                    <Icon name={icon} size={18} weight="bold" />
                  </span>
                  <span className="category-pill-label">{name}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {searching && !hasSearchResults ? (
          <EmptyState
            query={query}
            clear={() => {
              setQuery("");
              setCategory("");
            }}
          />
        ) : searching ? (
          <>
            {establishmentsLoading && matchedEstablishments.length === 0 && (
              <p className="demo-note search-places-hint">Buscando estabelecimentos…</p>
            )}
            <EstablishmentsSearchSection
              items={matchedEstablishments}
              onOpen={onOpenEstablishment}
            />
            {filtered.length > 0 && (
              <section>
                <SectionTitle
                  title={`${filtered.length} evento${filtered.length === 1 ? "" : "s"}`}
                  onAll={() => go("explore")}
                />
                <div className="events-grid events-grid--home">
                  {filtered.map((event) => (
                    <EventCard
                      key={event.id}
                      variant="feed"
                      event={event}
                      onOpen={() => open(event)}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : filtered.length === 0 ? (
          <EmptyState
            query={query}
            clear={() => {
              setQuery("");
              setCategory("");
            }}
          />
        ) : (
          <>
            <section>
              <SectionTitle title="Em destaque" onAll={() => go("explore")} />
              <div className="featured-grid">
                {filtered
                  .filter((e) => e.featured)
                  .slice(0, 4)
                  .map((event) => (
                    <FeaturedCard key={event.id} event={event} onOpen={() => open(event)} />
                  ))}
              </div>
            </section>
            <section>
              <SectionTitle title="Acontece em Limoeiro" onAll={() => go("explore")} />
              <div className="events-feed">
                {groupEventsByDate(filtered.slice(0, 8)).map(({ label, events: dayEvents }) => (
                  <div className="events-feed-group" key={label}>
                    <h3 className="events-feed-date">{label}</h3>
                    <div className="events-grid events-grid--home">
                      {dayEvents.map((event) => (
                        <EventCard
                          key={event.id}
                          variant="feed"
                          event={event}
                          onOpen={() => open(event)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <div className="home-columns">
              <section className="mini-section">
                <div className="mini-heading">
                  <span className="mini-icon" aria-hidden>
                    <Icon name="clock" size={30} />
                  </span>
                  <div>
                    <h2>Hoje na cidade</h2>
                  </div>
                </div>
                {filtered
                  .filter((e) => e.date === "HOJE")
                  .map((e) => (
                    <MiniEvent key={e.id} event={e} onOpen={() => open(e)} />
                  ))}
              </section>
              <section className="mini-section">
                <div className="mini-heading">
                  <span className="mini-icon" aria-hidden>
                    <Icon name="ticket" size={30} weight="bold" />
                  </span>
                  <div>
                    <h2>Eventos gratuitos</h2>
                  </div>
                </div>
                {filtered
                  .filter((e) => e.price === "Gratuito")
                  .slice(0, 2)
                  .map((e) => (
                    <MiniEvent key={e.id} event={e} onOpen={() => open(e)} />
                  ))}
              </section>
            </div>
            <section>
              <SectionTitle title="Esportes e corridas" onAll={() => go("explore")} />
              <div className="horizontal-events">
                {filtered
                  .filter((e) => e.category === "Corridas e esportes")
                  .slice(0, 3)
                  .map((event) => (
                    <EventCard
                      compact
                      key={event.id}
                      event={event}
                      onOpen={() => open(event)}
                    />
                  ))}
              </div>
            </section>
          </>
        )}
        <p className="demo-note">
          Conteúdo demonstrativo. Confirme informações com os organizadores antes de comparecer.
        </p>
      </main>
    </>
  );
}

function MiniEvent({ event, onOpen }: { event: EventItem; onOpen: () => void }) {
  return (
    <button className="mini-event" onClick={onOpen}>
      <EventImage image={event.image} imageUrl={event.imageUrl} />
      <span>
        <small>{event.category}</small>
        <b>{event.title}</b>
        <em>
          {event.time} · {event.place}
        </em>
      </span>
      <Icon name="chevron" size={22} />
    </button>
  );
}

function EstablishmentCard({
  item,
  onOpen,
}: {
  item: EstablishmentListItem;
  onOpen: () => void;
}) {
  const initials = item.displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <button type="button" className="establishment-card" onClick={onOpen}>
      <span className="establishment-card-logo" aria-hidden>
        {initials || "LN"}
      </span>
      <span className="establishment-card-copy">
        <b>{item.displayName}</b>
        <small>{item.category}</small>
        {item.address ? <em>{item.address}</em> : null}
      </span>
      <Icon name="chevron" size={18} />
    </button>
  );
}

function EstablishmentsSearchSection({
  items,
  onOpen,
}: {
  items: EstablishmentListItem[];
  onOpen: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="establishment-search-section">
      <SectionTitle
        title={`${items.length} estabelecimento${items.length === 1 ? "" : "s"}`}
      />
      <div className="establishment-search-list">
        {items.map((item) => (
          <EstablishmentCard key={item.id} item={item} onOpen={() => onOpen(item.id)} />
        ))}
      </div>
    </section>
  );
}

function EmptyState({ query, clear }: { query: string; clear: () => void }) {
  return (
    <div className="empty-state">
      <span>
        <Icon name="search" size={28} />
      </span>
      <h2>Nenhum resultado encontrado</h2>
      <p>
        Não encontramos eventos nem estabelecimentos {query ? <>para “{query}”</> : "com estes filtros"}
        . Tente ampliar sua busca.
      </p>
      <button type="button" className="outline-button empty-state-clear" onClick={clear}>
        Limpar filtros
      </button>
    </div>
  );
}

function PageHero({
  eyebrow,
  title,
  text,
  children,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  text: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`page-hero ${className}`.trim()}>
      <div className="shell">
        {eyebrow && <span className="overline">{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}

function Explore({
  events,
  matchedEstablishments,
  establishmentsLoading,
  open,
  onOpenEstablishment,
  query,
  setQuery,
  eventsLoading,
}: {
  events: EventItem[];
  matchedEstablishments: EstablishmentListItem[];
  establishmentsLoading?: boolean;
  open: (e: EventItem) => void;
  onOpenEstablishment: (id: string) => void;
  query: string;
  setQuery: (s: string) => void;
  eventsLoading?: boolean;
}) {
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [cost, setCost] = useState("");
  const [publicOnly, setPublicOnly] = useState(false);
  const [family, setFamily] = useState(false);
  const [view, setView] = useState<"grid" | "map">("grid");
  const loading = eventsLoading ?? false;
  const result = events.filter((e) => {
    if (!eventMatchesQuery(e, query)) return false;
    if (category && e.category !== category) return false;
    if (date === "Hoje" && e.date !== "HOJE") return false;
    if (date === "Amanhã" && e.date !== "AMANHÃ") return false;
    if (date === "Fim de semana" && !["SÁBADO", "DOMINGO"].includes(e.date)) return false;
    if (cost === "Gratuito" && e.price !== "Gratuito") return false;
    if (cost === "Pago" && e.price === "Gratuito") return false;
    if (publicOnly && !e.public) return false;
    if (family && !e.family) return false;
    return true;
  });
  const clear = () => {
    setQuery("");
    setCategory("");
    setDate("");
    setCost("");
    setPublicOnly(false);
    setFamily(false);
  };
  const hasActiveFilters =
    Boolean(query.trim()) ||
    Boolean(category || date || cost || publicOnly || family);
  const totalHits = result.length + matchedEstablishments.length;
  const waitingPlaces = Boolean(query.trim()) && establishmentsLoading && matchedEstablishments.length === 0;

  return (
    <main className="shell explore-layout explore-page">
        <aside className="filter-panel">
          <div className="filter-title">
            <h3>Filtros</h3>
            <button onClick={clear}>Limpar</button>
          </div>
          <label>
            Categoria
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Todas as categorias</option>
              {categories.map(([c]) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="filter-group">
            <b>Quando?</b>
            <div className="wrap-chips">
              {["Hoje", "Amanhã", "Fim de semana"].map((d) => (
                <Chip key={d} active={date === d} onClick={() => setDate(date === d ? "" : d)}>
                  {d}
                </Chip>
              ))}
            </div>
          </div>
          <label>
            Horário
            <select>
              <option>Qualquer horário</option>
              <option>Manhã</option>
              <option>Tarde</option>
              <option>Noite</option>
            </select>
          </label>
          <label>
            Localização
            <select>
              <option>Toda Limoeiro do Norte</option>
              <option>Centro</option>
              <option>Zona rural</option>
              <option>Até 5 km</option>
            </select>
          </label>
          <div className="filter-group">
            <b>Entrada</b>
            <div className="segmented">
              <button
                onClick={() => setCost(cost === "Gratuito" ? "" : "Gratuito")}
                className={cost === "Gratuito" ? "active" : ""}
              >
                Gratuito
              </button>
              <button
                onClick={() => setCost(cost === "Pago" ? "" : "Pago")}
                className={cost === "Pago" ? "active" : ""}
              >
                Pago
              </button>
            </div>
          </div>
          <Toggle checked={publicOnly} setChecked={setPublicOnly} label="Instituições públicas" />
          <Toggle checked={family} setChecked={setFamily} label="Para famílias" />
          <Toggle checked={false} setChecked={() => {}} label="Eventos privados" />
        </aside>
        <section className="results">
          <div className="results-head">
            <div>
              <h2>
                {hasActiveFilters
                  ? `${totalHits} ${totalHits === 1 ? "resultado" : "resultados"} na busca`
                  : `${result.length} ${result.length === 1 ? "evento" : "eventos"} em Limoeiro`}
              </h2>
              <p>
                {query.trim()
                  ? `Eventos e estabelecimentos para “${query.trim()}”`
                  : hasActiveFilters
                    ? "Com os filtros selecionados"
                    : "Explore eventos e lugares na cidade"}
              </p>
            </div>
            <div className="view-switch">
              <button
                type="button"
                className={view === "grid" ? "active" : ""}
                onClick={() => setView("grid")}
                aria-label="Cards"
              >
                <Icon name="grid" />
              </button>
              <button
                type="button"
                className={view === "map" ? "active" : ""}
                onClick={() => setView("map")}
                aria-label="Mapa"
              >
                <Icon name="map" />
              </button>
            </div>
          </div>
          {loading && !query.trim() && totalHits === 0 ? (
            <Skeleton />
          ) : view === "map" ? (
            <EventsMap events={result} onOpen={open} />
          ) : totalHits === 0 && !waitingPlaces ? (
            <EmptyState query={query} clear={clear} />
          ) : (
            <>
              {waitingPlaces && (
                <p className="demo-note search-places-hint">Buscando estabelecimentos…</p>
              )}
              <EstablishmentsSearchSection
                items={matchedEstablishments}
                onOpen={onOpenEstablishment}
              />
              {loading && query.trim() && result.length === 0 ? (
                <p className="demo-note">Carregando eventos…</p>
              ) : null}
              {result.length > 0 && (
                <div className="events-grid events-grid--home">
                  {result.map((event) => (
                    <EventCard
                      key={event.id}
                      variant="feed"
                      event={event}
                      onOpen={() => open(event)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
    </main>
  );
}

function Toggle({
  checked,
  setChecked,
  label,
}: {
  checked: boolean;
  setChecked: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
      <i />
    </label>
  );
}

function Skeleton() {
  return (
    <div className="events-grid">
      {[1, 2, 3, 4].map((n) => (
        <div className="skeleton-card" key={n}>
          <div />
          <span />
          <span />
          <small />
        </div>
      ))}
    </div>
  );
}

function eventMatchesOrgFilter(event: EventItem, filter: string) {
  if (!filter.trim()) return true;
  const organizer = event.organizer.toLowerCase();
  const term = filter.toLowerCase();
  return organizer.includes(term) || term.includes(organizer);
}

function MyAgenda({
  events,
  open,
  go,
  loading,
  role,
}: {
  events: EventItem[];
  open: (e: EventItem) => void;
  go: (p: Page) => void;
  loading: boolean;
  role: UserRole;
}) {
  const goingIds = useGoingEventIds(role);
  const goingSet = new Set(goingIds);
  const mine = events.filter((e) => goingSet.has(e.id));
  const grouped = groupEventsByDate(mine);

  return (
    <>
      <PageHero
        title="Minha agenda"
        text="Eventos em que você marcou Quero ir na sua conta VIVA."
      />
      <main className="shell page-body my-agenda-body">
        {loading ? (
          <Skeleton />
        ) : mine.length === 0 ? (
          <div className="empty-state my-agenda-empty">
            <span>
              <Icon name="calendar" size={28} />
            </span>
            <h2>Nada na sua agenda ainda</h2>
            <p>
              Ao ver um evento, toque em <b>Quero ir</b> para guardá-lo aqui e acompanhar o que
              você pretende participar.
            </p>
            <button type="button" className="outline-button" onClick={() => go("explore")}>
              Explorar eventos
            </button>
          </div>
        ) : (
          <>
            <p className="my-agenda-count">
              {mine.length === 1 ? "1 evento confirmado" : `${mine.length} eventos confirmados`}
            </p>
            <div className="events-feed my-agenda-feed">
              {grouped.map(({ label, events: dayEvents }) => (
                <div className="events-feed-group" key={label}>
                  <h3 className="events-feed-date">{label}</h3>
                  <div className="events-grid events-grid--home">
                    {dayEvents.map((event) => (
                      <EventCard
                        key={event.id}
                        variant="feed"
                        event={event}
                        onOpen={() => open(event)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}

function PublicAgenda({ events, open }: { events: EventItem[]; open: (e: EventItem) => void }) {
  const [orgFilter, setOrgFilter] = useState("");
  const publicEvents = events.filter((e) => e.public);
  const displayed = publicEvents.filter((e) => eventMatchesOrgFilter(e, orgFilter));
  const orgOptions = [
    ...new Set([
      ...publicEvents.map((e) => e.organizer),
      "Prefeitura Municipal",
      "Secretaria de Saúde",
      "Secretaria de Cultura",
      "Casa do Empreendedor",
    ]),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return (
    <>
      <PageHero
        eyebrow="SERVIÇO E CIDADANIA"
        title="Agenda Pública"
        text="Ações e programações de interesse público reunidas com origem institucional identificada."
      />
      <main className="shell page-body">
        <div className="info-alert">
          <Icon name="check" />
          <p>
            <b>Publicações institucionais identificadas</b>
            <br />
            Os itens desta área informam o órgão responsável. Como este é um protótipo, confirme
            sempre nos canais oficiais.
          </p>
        </div>
        <div className="public-layout">
          <div>
            <SectionTitle title="Próximas ações" />
            <div className="public-list">
              {displayed.length === 0 && (
                <p className="public-empty">
                  Nenhuma ação encontrada para este órgão.{" "}
                  <button type="button" className="text-link" onClick={() => setOrgFilter("")}>
                    Ver todas
                  </button>
                </p>
              )}
              {displayed.map((event) => (
                <article key={event.id} className="public-card">
                  <EventImage image={event.image} imageUrl={event.imageUrl} />
                  <div className="public-card-copy">
                    <span className="official-label">
                      <Icon name="building" size={14} /> PUBLICAÇÃO INSTITUCIONAL
                    </span>
                    <h2>{event.title}</h2>
                    <p>{event.description}</p>
                    <div className="info-grid">
                      <span>
                        <Icon name="building" /> <small>Órgão</small>
                        <b>{event.organizer}</b>
                      </span>
                      <span>
                        <Icon name="calendar" />
                        <small>Data e hora</small>
                        <b>
                          {event.day} · {event.time}
                        </b>
                      </span>
                      <span>
                        <Icon name="pin" />
                        <small>Local</small>
                        <b>{event.place}</b>
                      </span>
                      <span>
                        <Icon name="users" />
                        <small>Público-alvo</small>
                        <b>{event.audience}</b>
                      </span>
                    </div>
                    <div className="card-actions">
                      <span className="free-pill">Gratuito</span>
                      <button
                        type="button"
                        className="public-official-btn"
                        onClick={() => open(event)}
                      >
                        Ver informações oficiais <Icon name="arrow" size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <aside className="official-aside">
            <h3>Órgãos e instituições</h3>
            <p className="official-aside-hint">Toque para filtrar as ações por órgão.</p>
            <ul className="official-org-list">
              <li>
                <button
                  type="button"
                  className={orgFilter === "" ? "active" : ""}
                  onClick={() => setOrgFilter("")}
                >
                  <span className="official-org-icon">
                    <Icon name="grid" size={16} />
                  </span>
                  <span className="official-org-label">Todos os órgãos</span>
                  <Icon name="chevron" size={15} />
                </button>
              </li>
              {orgOptions.map((name, i) => (
                <li key={name}>
                  <button
                    type="button"
                    className={orgFilter === name ? "active" : ""}
                    onClick={() => setOrgFilter((current) => (current === name ? "" : name))}
                  >
                    <span className="official-org-icon">
                      <Icon name={i === 0 ? "home" : "building"} size={16} />
                    </span>
                    <span className="official-org-label">{name}</span>
                    <Icon name="chevron" size={15} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="source-box">
              <Icon name="bell" />
              <b>Receba atualizações</b>
              <p>Salve ações públicas na sua agenda para acompanhar novidades.</p>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}

function buildWhatsAppUrl(contact: string | undefined, eventTitle: string) {
  if (!contact?.trim()) return null;
  let digits = contact.replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (!digits.startsWith("55")) digits = `55${digits}`;
  const text = encodeURIComponent(
    `Olá! Vi o evento "${eventTitle}" no VIVA e gostaria de mais informações.`,
  );
  return `https://wa.me/${digits}?text=${text}`;
}

function formatRemindAt(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function creatorCoverFallbackIndex(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash + id.charCodeAt(i) * 17) % 11;
  }
  return hash;
}

function CreatorProfile({
  creatorId,
  back,
  open,
  viewerUserId,
  viewerRole,
  onBoostActivated,
}: {
  creatorId: string;
  back: () => void;
  open: (e: EventItem) => void;
  viewerUserId?: string | null;
  viewerRole: UserRole;
  onBoostActivated?: () => void;
}) {
  const [creator, setCreator] = useState<CreatorProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [boostOpen, setBoostOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    void fetchCreator(creatorId)
      .then(({ creator: data }) => {
        setCreator(data);
        setError(null);
      })
      .catch(() => setError("Não foi possível carregar o perfil do criador."))
      .finally(() => setLoading(false));
  }, [creatorId]);

  if (loading) {
    return (
      <main className="creator-profile-page">
        <div className="shell page-body">
          <p className="demo-note">Carregando perfil…</p>
        </div>
      </main>
    );
  }

  if (error || !creator) {
    return (
      <main className="creator-profile-page">
        <div className="shell unavailable">
          <Icon name="user" size={40} />
          <h1>Perfil indisponível</h1>
          <p>{error ?? "Este organizador não foi encontrado."}</p>
          <button type="button" onClick={back} className="primary-button">
            Voltar
          </button>
        </div>
      </main>
    );
  }

  const cover = creator.events[0];
  const initials = creator.displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const eventCountLabel =
    creator.eventCount === 1 ? "evento publicado" : "eventos publicados";
  const isOwner =
    viewerRole === "professional" &&
    Boolean(viewerUserId) &&
    viewerUserId === creator.id;

  return (
    <main className="creator-profile-page">
      <HomeBoostModal
        open={boostOpen}
        onClose={() => setBoostOpen(false)}
        establishmentName={creator.displayName}
        onActivated={() => onBoostActivated?.()}
      />
      <div className="shell breadcrumb creator-breadcrumb-desktop">
        <button type="button" onClick={back}>
          Voltar
        </button>
        <Icon name="chevron" size={14} />
        <span>{creator.displayName}</span>
      </div>
      <div
        className={`creator-cover-stage${cover ? "" : " creator-cover-stage--placeholder"}`}
      >
        <EventImage
          image={cover?.image ?? creatorCoverFallbackIndex(creator.id)}
          imageUrl={cover?.imageUrl}
          className="creator-cover-media"
          alt=""
        />
        <div className="creator-cover-shade" aria-hidden />
        <div className="detail-hero-tools creator-cover-tools">
          <button
            type="button"
            className="detail-hero-icon-btn"
            aria-label="Voltar"
            onClick={back}
          >
            <Icon name="arrowLeft" size={20} />
          </button>
        </div>
      </div>
      <div className="creator-sheet">
        <div className="shell creator-sheet-inner">
          <section className="profile-showcase creator-profile">
            <div className="creator-profile-header">
              <div className="creator-avatar-wrap">
                <span className="big-logo profile-avatar profile-avatar--round creator-profile-avatar">
                  {initials || "VI"}
                </span>
              </div>
              <div className="profile-intro creator-profile-intro">
              <div className="profile-name-row creator-profile-headline">
                <h1>{creator.displayName}</h1>
                {isOwner && (
                  <button
                    type="button"
                    className="primary-button creator-boost-btn"
                    onClick={() => setBoostOpen(true)}
                  >
                    <Icon name="sparkles" size={16} />
                    Impulsionar
                  </button>
                )}
              </div>
              <div className="profile-intro-content">
                <p className="detail-meta-line creator-meta-mobile">
                  <Icon name="pin" size={17} />
                  <span>{creator.city}</span>
                </p>
                <p className="detail-meta-line creator-meta-mobile">
                  <Icon name="calendar" size={17} />
                  <span>
                    <strong>{creator.eventCount}</strong> {eventCountLabel}
                  </span>
                </p>
                <p className="profile-subtitle creator-subtitle-desktop">
                  {creator.subtitle !== "Organizador de eventos" && (
                    <>
                      {creator.subtitle}
                      <span aria-hidden> · </span>
                    </>
                  )}
                  {creator.city}
                </p>
                <p className="profile-highlights creator-highlights-desktop">
                  <span>
                    <strong>{creator.eventCount}</strong> {eventCountLabel}
                  </span>
                  <span className="profile-highlights-sep" aria-hidden />
                  <span>{creator.city}</span>
                </p>
              </div>
              </div>
            </div>
            <div className="profile-body creator-profile-body">
              <div className="profile-panel creator-about-panel">
                <h2>Sobre {creator.displayName}</h2>
                <p>
                  {creator.displayName} publica experiências e programações em{" "}
                  {creator.city}. Explore o portfólio, salve seus favoritos e acompanhe novas
                  datas.
                </p>
                <ul className="profile-meta">
                  <li>
                    <Icon name="pin" size={18} />
                    <span>
                      <small>Local</small>
                      <b>{creator.city}</b>
                    </span>
                  </li>
                  <li>
                    <Icon name="calendar" size={18} />
                    <span>
                      <small>Portfólio</small>
                      <b>
                        {creator.eventCount} evento{creator.eventCount === 1 ? "" : "s"} ativo
                        {creator.eventCount === 1 ? "" : "s"}
                      </b>
                    </span>
                  </li>
                </ul>
              </div>
              <div className="profile-panel profile-panel-compact creator-dates-panel">
                <h2>Próximas datas</h2>
                {creator.events.length === 0 ? (
                  <p className="profile-empty">Nenhum evento publicado no momento.</p>
                ) : (
                  <div className="profile-mini-list">
                    {creator.events.slice(0, 4).map((e) => (
                      <MiniEvent key={e.id} event={e} onOpen={() => open(e)} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
          {creator.events.length > 0 && (
            <section className="creator-events-section">
              <SectionTitle title="Todos os eventos" />
              <div className="events-grid events-grid--home creator-events-grid">
                {creator.events.map((event) => (
                  <EventCard
                    key={event.id}
                    variant="feed"
                    event={event}
                    onOpen={() => open(event)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

const DETAIL_GOING_AVATARS = ["AM", "JS", "LC", "RP"];

function DetailGoingSocial({ count }: { count: number }) {
  if (count <= 0) {
    return (
      <div className="detail-going detail-going--empty">
        <p>Seja a primeira pessoa a marcar <strong>Quero ir</strong>.</p>
      </div>
    );
  }

  const avatarLabels = DETAIL_GOING_AVATARS.slice(0, Math.min(count, DETAIL_GOING_AVATARS.length));

  return (
    <div className="detail-going">
      <div className="detail-going-avatars" aria-hidden>
        {avatarLabels.map((label, index) => (
          <span key={label} style={{ zIndex: 10 - index }}>
            {label}
          </span>
        ))}
        {count > avatarLabels.length ? <span className="detail-going-more">+{count - avatarLabels.length}</span> : null}
      </div>
      <p>
        {count === 1 ? (
          <>
            <strong>1</strong> pessoa quer ir
          </>
        ) : (
          <>
            <strong>{count}</strong> pessoas querem ir
          </>
        )}
      </p>
    </div>
  );
}

type DetailFact = {
  icon: IconName;
  title: string;
  subtitle?: string;
  href?: string;
};

function DetailFactSection({ title, items }: { title: string; items: DetailFact[] }) {
  return (
    <section className="detail-fact-section">
      <h2 className="detail-fact-section-title">{title}</h2>
      <ul className="detail-fact-list">
        {items.map((item) => {
          const content = (
            <>
              <span className="detail-fact-icon" aria-hidden>
                <Icon name={item.icon} size={20} strokeWidth={1.75} />
              </span>
              <span className="detail-fact-copy">
                <strong>{item.title}</strong>
                {item.subtitle ? <small>{item.subtitle}</small> : null}
              </span>
            </>
          );
          return (
            <li key={`${title}-${item.icon}-${item.title}`}>
              {item.href ? (
                <a
                  className="detail-fact-row"
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {content}
                </a>
              ) : (
                <div className="detail-fact-row">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DetailQueroIrButton({
  going,
  onClick,
  compact = false,
  disabled = false,
}: {
  going: boolean;
  onClick: () => void;
  compact?: boolean;
  disabled?: boolean;
}) {
  const label = going ? "Desfazer" : "Quero ir";

  return (
    <button
      type="button"
      className={`detail-quero-ir-btn ${going ? "is-active" : ""} ${compact ? "detail-quero-ir-btn--compact" : ""}`}
      aria-pressed={going}
      aria-label={going ? "Desfazer — remover da sua agenda" : "Quero ir — salvar na sua agenda"}
      title={going ? "Remover da sua agenda" : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {going ? (
        <span className="detail-quero-ir-btn-content">
          <Icon name="check" size={compact ? 14 : 17} aria-hidden />
          <span>{label}</span>
        </span>
      ) : (
        <span className="detail-quero-ir-btn-content">{label}</span>
      )}
    </button>
  );
}

function Details({
  event,
  events,
  back,
  saved,
  reminder,
  remindAt,
  onToggleFavorite,
  onToggleReminder,
  onOpenCreator,
  onNeedAuthForGoing,
  open,
}: {
  event: EventItem | null;
  events: EventItem[];
  back: () => void;
  saved: boolean;
  reminder: boolean;
  remindAt: string | null;
  onToggleFavorite: () => Promise<boolean>;
  onToggleReminder: () => Promise<boolean>;
  onOpenCreator: (creatorId: string) => void;
  onNeedAuthForGoing: () => void;
  open: (e: EventItem) => void;
}) {
  const [shared, setShared] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const eventId = event?.id ?? "";
  const {
    going,
    toggle: toggleGoing,
    count: goingCount,
    toggling: goingToggling,
  } = useEventGoing(eventId);
  if (!event)
    return (
      <div className="shell unavailable">
        <Icon name="calendar" size={40} />
        <h1>Evento indisponível</h1>
        <p>Este evento pode ter sido removido ou ainda não está disponível.</p>
        <button onClick={back} className="primary-button">
          Voltar ao início
        </button>
      </div>
    );
  const share = async () => {
    try {
      const outcome = await shareEventLink({
        eventId: event.id,
        title: event.title,
        description: event.description,
      });
      setSaveNotice(outcome === "native" ? "Compartilhado" : "Link copiado");
      setShared(true);
      setTimeout(() => {
        setShared(false);
        setSaveNotice(null);
      }, 2600);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSaveNotice(
        error instanceof ApiError ? error.message : "Não foi possível compartilhar",
      );
      setTimeout(() => setSaveNotice(null), 3200);
    }
  };
  const handleFavorite = async () => {
    const wasSaved = saved;
    try {
      const applied = await onToggleFavorite();
      if (!applied) return;
      setSaveNotice(wasSaved ? "Removido dos favoritos" : "Evento favoritado");
      setTimeout(() => setSaveNotice(null), 2600);
    } catch (error) {
      setSaveNotice(error instanceof ApiError ? error.message : "Não foi possível favoritar");
      setTimeout(() => setSaveNotice(null), 3200);
    }
  };
  const handleReminder = async () => {
    const wasOn = reminder;
    try {
      const applied = await onToggleReminder();
      if (!applied) return;
      setSaveNotice(
        wasOn
          ? "Lembrete desativado"
          : "Lembrete ativado — você será avisado antes do evento",
      );
      setTimeout(() => setSaveNotice(null), 3200);
    } catch (error) {
      setSaveNotice(error instanceof ApiError ? error.message : "Não foi possível ativar lembrete");
      setTimeout(() => setSaveNotice(null), 3200);
    }
  };
  const handleGoing = async () => {
    const wasOn = going;
    try {
      if (!getToken()) {
        onNeedAuthForGoing();
        return;
      }
      const applied = await toggleGoing();
      if (!applied) {
        setSaveNotice("Aguarde ou faça login novamente no app.");
        setTimeout(() => setSaveNotice(null), 3200);
        return;
      }
      setSaveNotice(
        wasOn ? "Removido da sua agenda" : "Confirmado — você marcou Quero ir",
      );
      setTimeout(() => setSaveNotice(null), 2800);
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : "Não foi possível salvar. Confira a internet e se a API está ativa (pnpm dev:all).";
      setSaveNotice(msg);
      setTimeout(() => setSaveNotice(null), 4200);
    }
  };
  const remindLabel = formatRemindAt(remindAt);
  const organizerInitials = event.organizer
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const detailDateLabel = `${event.date.charAt(0)}${event.date.slice(1).toLowerCase()}, ${event.day.toLowerCase()}`;
  const aboutNote =
    " Esta publicação usa dados demonstrativos criados para apresentar a experiência do VIVA. Verifique disponibilidade, horários e condições diretamente com o organizador.";
  const aboutFull = `${event.description}${aboutNote}`;
  const whatsAppUrl = buildWhatsAppUrl(event.contact, event.title);
  const mapsUrl = buildMapsUrl(event);
  const gettingThereFacts: DetailFact[] = [
    {
      icon: "pin",
      title: event.place,
      subtitle: event.address || "Endereço confirmar com o organizador",
    },
    {
      icon: "map",
      title: "Abrir no mapa",
      subtitle: "Ver rota e localização",
      href: mapsUrl,
    },
  ];
  const atEventFacts: DetailFact[] = [
    {
      icon: "calendar",
      title: detailDateLabel,
      subtitle: event.day,
    },
    {
      icon: "clock",
      title: event.time,
      subtitle: "Horário do evento",
    },
    {
      icon: "ticket",
      title: event.price,
      subtitle: "Entrada",
    },
    {
      icon: "user",
      title: event.family ? "Classificação livre" : "Consulte o organizador",
      subtitle: "Público",
    },
    {
      icon: event.registration ? "list" : "ticket",
      title: event.registration ? "Inscrição necessária" : "Portas abertas",
      subtitle: "Forma de acesso",
    },
  ];
  return (
    <main className="details-page">
      <div className="shell breadcrumb detail-breadcrumb-desktop">
        <button onClick={back}>Início</button>
        <Icon name="chevron" size={14} />
        <span className="breadcrumb-current">{event.title}</span>
      </div>
      <div className="detail-hero-stage">
        <EventImage
          image={event.image}
          imageUrl={event.imageUrl}
          className="detail-hero-cover"
        />
        {event.public && (
          <div className="detail-badges detail-badges-desktop">
            <span className="official-label">Institucional</span>
          </div>
        )}
        <div className="detail-hero-tools">
          <button
            type="button"
            className="detail-hero-icon-btn"
            aria-label="Voltar"
            onClick={back}
          >
            <Icon name="arrowLeft" size={20} />
          </button>
          <div className="detail-hero-tools-end">
            <button
              type="button"
              className={`detail-hero-icon-btn ${saved ? "is-active" : ""}`}
              aria-label={saved ? "Remover dos favoritos" : "Salvar evento"}
              onClick={handleFavorite}
            >
              <Icon name="bookmark" size={20} />
            </button>
            <button
              type="button"
              className="detail-hero-icon-btn"
              aria-label="Compartilhar evento"
              onClick={share}
            >
              <Icon name="shareUp" size={20} />
            </button>
          </div>
        </div>
        <div className="detail-hero-shade-mobile" aria-hidden />
        <div className="detail-hero-copy-mobile">
          <p className="detail-hero-eyebrow">{event.category}</p>
          <h1 className="detail-hero-title-mobile">{event.title}</h1>
          <p className="detail-hero-subplace">{event.place}</p>
        </div>
      </div>
      <div className="detail-sheet">
        <div className="detail-layout details-inner">
          <article className="detail-main">
            <div className="detail-mobile-head">
              <h1 className="detail-title-mobile">{event.title}</h1>
              <DetailGoingSocial count={goingCount} />
            </div>
            <span className="overline detail-overline-desktop">
              {event.day} · {event.time}
            </span>
            <h1 className="detail-title-desktop">{event.title}</h1>
            <div className="detail-actions-mobile">
              <button type="button" className={saved ? "is-active" : ""} onClick={handleFavorite}>
                <span>
                  <Icon name="heart" size={17} />
                </span>
                {saved ? "Favorito" : "Favoritar"}
              </button>
              <button type="button" className={reminder ? "is-active" : ""} onClick={handleReminder}>
                <span>
                  <Icon name="bell" size={17} />
                </span>
                {reminder ? "Lembrete on" : "Lembrete"}
              </button>
              <button type="button" onClick={share}>
                <span>
                  <Icon name="shareUp" size={17} />
                </span>
                {shared ? "Link copiado" : "Compartilhar"}
              </button>
            </div>
            {saveNotice && <p className="save-notice save-notice-mobile">{saveNotice}</p>}
            <DetailFactSection title="Como chegar" items={gettingThereFacts} />
            <DetailFactSection title="No evento" items={atEventFacts} />
            <section className="detail-about-section">
              <h2 className="detail-fact-section-title">Sobre</h2>
              <p className={aboutExpanded ? "detail-about-expanded" : "detail-about-clamp"}>
                {aboutFull}
              </p>
              <button
                type="button"
                className="detail-read-more"
                onClick={() => setAboutExpanded((open) => !open)}
              >
                {aboutExpanded ? "Ver menos" : "Ler mais"}
              </button>
            </section>
            <section className="detail-map-section">
              <h2 className="detail-fact-section-title">Mapa</h2>
              <div className="location-card location-card--detail-sheet">
                <EventLocationMap latitude={event.latitude} longitude={event.longitude} />
              </div>
            </section>
            <section className="detail-contact-section">
              <h2 className="detail-fact-section-title">Contato</h2>
              <div className="detail-organizer-card">
                <div className="detail-organizer-avatar">
                  <span>{organizerInitials || "OR"}</span>
                  <span className="detail-organizer-verified" title="Organizador verificado">
                    <Icon name="check" size={11} />
                  </span>
                </div>
                <div className="detail-organizer-copy">
                  <b className="detail-organizer-name">{event.organizer}</b>
                  <button
                    type="button"
                    className="detail-organizer-profile-btn"
                    disabled={!event.creatorId}
                    onClick={() => event.creatorId && onOpenCreator(event.creatorId)}
                  >
                    Ver perfil
                  </button>
                </div>
                <div className="detail-organizer-actions">
                  {whatsAppUrl ? (
                    <a
                      href={whatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="detail-organizer-action detail-organizer-action--whatsapp"
                      aria-label="Chamar no WhatsApp"
                    >
                      <Icon name="whatsapp" size={20} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="detail-organizer-action detail-organizer-action--whatsapp"
                      disabled
                      aria-label="WhatsApp não informado pelo organizador"
                      title="WhatsApp não informado"
                    >
                      <Icon name="whatsapp" size={20} />
                    </button>
                  )}
                </div>
              </div>
            </section>
            <section className="detail-org-desktop">
              <h2>Organização</h2>
              <div className="organizer-inline">
                <span>{organizerInitials || "OR"}</span>
                <div>
                  <b>{event.organizer}</b>
                  <p>Organizador verificado no protótipo VIVA</p>
                </div>
                <button
                  type="button"
                  disabled={!event.creatorId}
                  onClick={() => event.creatorId && onOpenCreator(event.creatorId)}
                >
                  Ver perfil
                </button>
              </div>
            </section>
          </article>
        <aside className="detail-aside">
          <div className="ticket-card">
            <h3 className="detail-aside-card-title">Informações do evento</h3>
            <div className="detail-aside-primary-action">
              <DetailQueroIrButton
              going={going}
              onClick={() => void handleGoing()}
              disabled={goingToggling}
            />
            </div>
            <div>
              <Icon name="calendar" />
              <span>
                <small>Data</small>
                <b>
                  {event.day} · {event.date.toLowerCase()}
                </b>
              </span>
            </div>
            <div>
              <Icon name="clock" />
              <span>
                <small>Horário</small>
                <b>{event.time}</b>
              </span>
            </div>
            <div>
              <Icon name="pin" />
              <span>
                <small>Local</small>
                <b>{event.place}</b>
              </span>
            </div>
            <a
              className="detail-maps-link detail-aside-maps-link"
              href={buildMapsUrl(event)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir no mapa <Icon name="arrow" size={15} />
            </a>
            <div>
              <Icon name="user" />
              <span>
                <small>Classificação</small>
                <b>{event.family ? "Livre" : "Consulte o organizador"}</b>
              </span>
            </div>
            <hr />
            <small>Entrada</small>
            <strong>
              {event.price}
            </strong>
            <DetailGoingSocial count={goingCount} />
            {event.registration && event.externalLink && (
              <a
                className="outline-button detail-inscricao-btn"
                href={event.externalLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Fazer inscrição
              </a>
            )}
            {reminder && remindLabel && (
              <p className="reminder-hint">
                <Icon name="bell" size={14} /> Lembrete em {remindLabel}
              </p>
            )}
            {saveNotice && <p className="save-notice">{saveNotice}</p>}
            <div className="side-actions side-actions-triple">
              <button type="button" className={saved ? "is-active" : ""} onClick={handleFavorite}>
                <span>
                  <Icon name="heart" size={16} />
                </span>
                {saved ? "Favorito" : "Favoritar"}
              </button>
              <button type="button" className={reminder ? "is-active" : ""} onClick={handleReminder}>
                <span>
                  <Icon name="bell" size={16} />
                </span>
                {reminder ? "Lembrete" : "Lembrete"}
              </button>
              <button type="button" onClick={share}>
                <span>
                  <Icon name="shareUp" size={16} />
                </span>
                {shared ? "Copiado" : "Compartilhar"}
              </button>
            </div>
          </div>
          <div className="contact-card">
            <b>Fale com o organizador</b>
            <p>{event.contact || "WhatsApp não informado pelo organizador"}</p>
            {whatsAppUrl ? (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-card-whatsapp"
              >
                Chamar no WhatsApp
              </a>
            ) : (
              <button type="button" disabled>
                WhatsApp indisponível
              </button>
            )}
          </div>
        </aside>
        </div>
      </div>
      <section className="related details-inner">
        <SectionTitle title="Você também pode gostar" />
        <div className="events-grid events-grid--home">
          {events
            .filter((e) => e.id !== event.id)
            .slice(0, 3)
            .map((e) => (
              <EventCard key={e.id} variant="feed" event={e} onOpen={() => open(e)} />
            ))}
        </div>
      </section>
      <div className="detail-quero-ir-bar">
        {saveNotice && <p className="detail-quero-ir-bar-notice">{saveNotice}</p>}
        <DetailQueroIrButton
          going={going}
          onClick={() => void handleGoing()}
          disabled={goingToggling}
        />
      </div>
    </main>
  );
}

function ApiBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="api-banner shell" role="status">
      <p>{message}</p>
      <button type="button" className="outline-button" onClick={onRetry}>
        Tentar novamente
      </button>
    </div>
  );
}

function Publish({
  go,
  onPublished,
  editEvent,
  onEditDone,
}: {
  go: (p: Page) => void;
  onPublished?: () => void;
  editEvent?: EventItem | null;
  onEditDone?: () => void;
}) {
  const isEdit = Boolean(editEvent?.id);
  const [step, setStep] = useState(1);
  const [successOpen, setSuccessOpen] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverCropOpen, setCoverCropOpen] = useState(false);
  const [coverCropFile, setCoverCropFile] = useState<File | null>(null);
  const [coverSourceFile, setCoverSourceFile] = useState<File | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [mapRecenter, setMapRecenter] = useState(0);
  const coverAccept = "image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";
  const [form, setForm] = useState(EMPTY_PUBLISH_FORM);

  useEffect(() => {
    if (!editEvent?.id) return;
    setStep(1);
    setSubmitError(null);
    setForm(publishFormFromEvent(editEvent));
    setCoverFile(null);
    setCoverSourceFile(null);
    setCoverError(null);
    if (coverPreview?.startsWith("blob:")) URL.revokeObjectURL(coverPreview);
    setCoverPreview(editEvent.imageUrl || null);
  }, [editEvent?.id]);
  const change = (key: string, value: string | boolean | number | null) =>
    setForm({ ...form, [key]: value });
  const publishFormError = (current: number): string | null => {
    if (current === 1) {
      if (!form.title.trim()) return "Informe o nome do evento.";
      if (!form.category) return "Selecione uma categoria.";
      if (!form.description.trim()) return "Informe a descrição.";
    }
    if (current === 2) {
      if (!form.date) return "Informe a data do evento.";
      if (!form.start) return "Informe o horário de início.";
      if (!form.place.trim()) return "Informe o nome do local.";
      if (!form.organizer.trim()) return "Informe o organizador.";
      if (!form.contact.trim()) return "Informe um contato (WhatsApp ou telefone).";
      if (form.mapEnabled && !form.mapConfirmed) {
        return "Toque no mapa para confirmar onde o evento acontece.";
      }
      if (form.registration && !form.link.trim()) {
        return "Informe o link de inscrição (página ou formulário).";
      }
      if (form.link.trim() && !isValidHttpUrl(form.link)) {
        return "Link inválido. Use http:// ou https://.";
      }
    }
    if (current === 3) {
      return publishFormError(1) ?? publishFormError(2);
    }
    return null;
  };
  const onPickCover = (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    const okType =
      file.type.startsWith("image/") ||
      /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
    if (!okType) {
      setCoverError("Use PNG, JPG ou WEBP (fotos do iPhone também funcionam).");
      return;
    }
    const maxBytes = 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      setCoverError("A imagem passa de 8 MB. Escolha um arquivo menor.");
      return;
    }
    setCoverCropFile(file);
    setCoverCropOpen(true);
  };
  const applyCroppedCover = (file: File, previewUrl: string) => {
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverSourceFile(coverCropFile);
    setCoverFile(file);
    setCoverPreview(previewUrl);
    setCoverCropOpen(false);
    setCoverCropFile(null);
    if (coverInputRef.current) coverInputRef.current.value = "";
  };
  const closeCoverCrop = () => {
    setCoverCropOpen(false);
    setCoverCropFile(null);
    if (coverInputRef.current) coverInputRef.current.value = "";
  };
  const publishEvent = async () => {
    const validationError = publishFormError(3);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }
    if (!getToken()) {
      setSubmitError("Entre na sua conta para publicar o evento.");
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    const payload = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      date: form.date,
      start: form.start,
      end: form.end || undefined,
      place: form.place.trim(),
      address: form.address.trim(),
      free: form.free,
      price: form.price,
      organizer: form.organizer.trim(),
      contact: form.contact.trim(),
      link: normalizeHttpUrl(form.link) ?? "",
      family: form.family,
      registration: form.registration,
      latitude: form.mapEnabled ? form.latitude : null,
      longitude: form.mapEnabled ? form.longitude : null,
      cover: coverFile,
    };
    try {
      if (isEdit && editEvent) {
        await updateEvent(editEvent.id, payload);
      } else {
        await createEvent(payload);
      }
      setSuccessOpen(true);
      onPublished?.();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Falha ao enviar evento");
    } finally {
      setSubmitting(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const validationError = publishFormError(step);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }
    setSubmitError(null);
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    void publishEvent();
  };
  const closeSuccess = (next: "home" | "again" | "dashboard") => {
    setSuccessOpen(false);
    if (next === "home") {
      go("home");
      return;
    }
    if (next === "dashboard") {
      go("dashboard");
      return;
    }
    setStep(1);
    setCoverFile(null);
    setCoverSourceFile(null);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverPreview(null);
    setForm(EMPTY_PUBLISH_FORM);
    onEditDone?.();
  };

  const geocodePublishAddress = async () => {
    const query = [form.address.trim(), form.place.trim()].filter(Boolean).join(", ");
    if (!query) return;
    try {
      const hit = await geocodeSearch(query, { biasCity: "Limoeiro do Norte, CE" });
      if (!hit) {
        setSubmitError("Não encontramos esse endereço no mapa. Ajuste o pin manualmente.");
        return;
      }
      setForm((prev) => ({
        ...prev,
        latitude: hit.latitude,
        longitude: hit.longitude,
        mapConfirmed: true,
      }));
      setMapRecenter((k) => k + 1);
      setSubmitError(null);
    } catch {
      setSubmitError("Não foi possível buscar o endereço. Confirme o local tocando no mapa.");
    }
  };

  return (
    <div className="publish-page">
      <PageHero
        className="publish-hero"
        title={isEdit ? "Editar evento" : "Publique um evento"}
        text={
          isEdit
            ? "Atualize as informações e salve. A capa atual permanece se você não enviar outra."
            : "É simples, rápido e ajuda mais pessoas a descobrirem o que acontece por perto."
        }
      />
      <main className="publish-layout">
        <form className="publish-form" onSubmit={submit} noValidate>
          <div className="stepper">
            {["Informações", "Data e local", "Revisão"].map((x, i) => (
              <div className={step >= i + 1 ? "active" : ""} key={x}>
                <span>{step > i + 1 ? <Icon name="check" size={15} /> : i + 1}</span>
                <b>{x}</b>
              </div>
            ))}
          </div>
          {step === 1 && (
            <div className="form-section">
              <h2>Conte sobre o evento</h2>
              <p>Comece pelas informações que ajudam as pessoas a entender a proposta.</p>
              <label>
                Nome do evento *
                <input
                  required
                  value={form.title}
                  onChange={(e) => change("title", e.target.value)}
                  placeholder="Ex.: Feira Criativa do Vale"
                />
              </label>
              <label>
                Categoria *
                <select
                  required
                  value={form.category}
                  onChange={(e) => change("category", e.target.value)}
                >
                  <option value="">Selecione uma categoria</option>
                  {categories.map(([c]) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Descrição *
                <textarea
                  required
                  rows={5}
                  value={form.description}
                  onChange={(e) => change("description", e.target.value)}
                  placeholder="Descreva a experiência, a programação e para quem é o evento..."
                />
                <small>{form.description.length}/800 caracteres</small>
              </label>
              <div className="publish-cover-field">
                <span className="publish-cover-label">Imagem de capa</span>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept={coverAccept}
                  id="publish-cover"
                  className="publish-cover-input"
                  onChange={(e) => onPickCover(e.target.files?.[0])}
                />
                <label htmlFor="publish-cover" className="upload-box">
                  {coverPreview ? (
                    <img src={coverPreview} alt="Pré-visualização da capa" className="upload-preview" />
                  ) : (
                    <>
                      <Icon name="upload" size={27} />
                      <b>Toque para escolher uma imagem</b>
                      <small>PNG, JPG ou WEBP · até 8 MB</small>
                    </>
                  )}
                </label>
                {coverError && <p className="publish-cover-error">{coverError}</p>}
                {coverPreview && (
                  <div className="publish-cover-actions">
                    <button
                      type="button"
                      className="publish-cover-change"
                      onClick={() => coverInputRef.current?.click()}
                    >
                      Trocar imagem
                    </button>
                    <button
                      type="button"
                      className="publish-cover-change"
                      onClick={() => {
                        const source = coverSourceFile ?? coverFile;
                        if (source) {
                          setCoverCropFile(source);
                          setCoverCropOpen(true);
                        }
                      }}
                    >
                      Ajustar enquadramento
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="form-section">
              <h2>Quando e onde?</h2>
              <p>Preencha os dados práticos para ninguém perder o encontro.</p>
              <div className="form-row">
                <label>
                  Data *
                  <input
                    required
                    type="date"
                    value={form.date}
                    onChange={(e) => change("date", e.target.value)}
                  />
                </label>
                <label>
                  Início *
                  <input
                    required
                    type="time"
                    value={form.start}
                    onChange={(e) => change("start", e.target.value)}
                  />
                </label>
                <label>
                  Término
                  <input
                    type="time"
                    value={form.end}
                    onChange={(e) => change("end", e.target.value)}
                  />
                </label>
              </div>
              <label>
                Nome do local *
                <input
                  required
                  value={form.place}
                  onChange={(e) => change("place", e.target.value)}
                  placeholder="Ex.: Praça da Matriz"
                />
              </label>
              <label>
                Endereço
                <input
                  value={form.address}
                  onChange={(e) => change("address", e.target.value)}
                  placeholder="Rua, número, bairro"
                />
              </label>
              <div className="form-row">
                <label>
                  Organizador *
                  <input
                    required
                    value={form.organizer}
                    onChange={(e) => change("organizer", e.target.value)}
                    placeholder="Nome ou empresa"
                  />
                </label>
                <label>
                  Contato *
                  <input
                    required
                    value={form.contact}
                    onChange={(e) => change("contact", e.target.value)}
                    placeholder="WhatsApp ou telefone"
                  />
                </label>
              </div>
              <div className="entry-choice">
                <b>Como é a entrada?</b>
                <div>
                  <button
                    type="button"
                    className={form.free ? "active" : ""}
                    onClick={() => change("free", true)}
                  >
                    <Icon name="check" /> Gratuito
                  </button>
                  <button
                    type="button"
                    className={!form.free ? "active" : ""}
                    onClick={() => change("free", false)}
                  >
                    R$ Pago
                  </button>
                </div>
                {!form.free && (
                  <label>
                    Valor do ingresso
                    <input
                      value={form.price}
                      onChange={(e) => change("price", e.target.value)}
                      placeholder="R$ 0,00"
                    />
                  </label>
                )}
              </div>
              <div className="entry-choice">
                <b>Classificação</b>
                <div>
                  <button
                    type="button"
                    className={form.family ? "active" : ""}
                    onClick={() => change("family", true)}
                  >
                    <Icon name="check" /> Livre
                  </button>
                  <button
                    type="button"
                    className={!form.family ? "active" : ""}
                    onClick={() => change("family", false)}
                  >
                    Consulte
                  </button>
                </div>
              </div>
              <div className="entry-choice">
                <b>Tipo de participação</b>
                <div>
                  <button
                    type="button"
                    className={!form.registration ? "active" : ""}
                    onClick={() => change("registration", false)}
                  >
                    <Icon name="check" /> Portas abertas
                  </button>
                  <button
                    type="button"
                    className={form.registration ? "active" : ""}
                    onClick={() => change("registration", true)}
                  >
                    Inscrição
                  </button>
                </div>
                {form.registration && (
                  <label>
                    Link de inscrição *
                    <input
                      value={form.link}
                      onChange={(e) => change("link", e.target.value)}
                      placeholder="https://…"
                      inputMode="url"
                      autoComplete="url"
                    />
                  </label>
                )}
              </div>
              <div className="entry-choice publish-map-choice">
                <b>Mostrar no mapa</b>
                <p className="publish-map-choice-text">
                  Ative para marcar o ponto exato e exibir o evento no mapa da plataforma.
                </p>
                <label className="publish-map-switch">
                  <input
                    type="checkbox"
                    checked={form.mapEnabled}
                    onChange={(e) => {
                      const on = e.target.checked;
                      if (on) {
                        setForm((prev) => ({
                          ...prev,
                          mapEnabled: true,
                          latitude: prev.latitude ?? PUBLISH_MAP_DEFAULT.latitude,
                          longitude: prev.longitude ?? PUBLISH_MAP_DEFAULT.longitude,
                          mapConfirmed: false,
                        }));
                      } else {
                        setForm((prev) => ({
                          ...prev,
                          mapEnabled: false,
                          mapConfirmed: false,
                        }));
                      }
                    }}
                  />
                  <span>Confirmar localização no mapa</span>
                </label>
              </div>
              {form.mapEnabled && form.latitude != null && form.longitude != null && (
                <div className="publish-map-block">
                  <PublishLocationMap
                    latitude={form.latitude}
                    longitude={form.longitude}
                    recenterKey={mapRecenter}
                    onChange={(lat, lng) =>
                      setForm((prev) => ({
                        ...prev,
                        latitude: lat,
                        longitude: lng,
                        mapConfirmed: true,
                      }))
                    }
                  />
                  {(form.address.trim() || form.place.trim()) && (
                    <button
                      type="button"
                      className="publish-map-geocode"
                      onClick={() => void geocodePublishAddress()}
                    >
                      Buscar endereço no mapa
                    </button>
                  )}
                  {form.mapConfirmed ? (
                    <p className="publish-map-confirmed">
                      <Icon name="check" size={16} /> Local confirmado no mapa
                    </p>
                  ) : (
                    <p className="publish-map-pending">Toque no mapa para confirmar o local.</p>
                  )}
                </div>
              )}
            </div>
          )}
          {step === 3 && (
            <div className="form-section">
              <h2>{isEdit ? "Revise antes de salvar" : "Revise antes de publicar"}</h2>
              <p>Veja como seu evento aparecerá para as pessoas.</p>
              <div className="preview-event publish-preview">
                {coverPreview ? (
                  <img src={coverPreview} alt="" className="event-image event-image-photo" />
                ) : (
                  <EventImage image={0} />
                )}
                <div>
                  <span className="eyebrow">{form.category || "Categoria do evento"}</span>
                  <h2>{form.title || "Nome do seu evento"}</h2>
                  <p>
                    <Icon name="calendar" /> {form.date || "Data a definir"} ·{" "}
                    {form.start || "--:--"}
                  </p>
                  <p>
                    <Icon name="pin" /> {form.place || "Local a definir"}
                  </p>
                  <div className="publish-preview-info">
                    <span>
                      <small>Entrada</small>
                      <b>{form.free ? "Gratuito" : form.price || "Pago"}</b>
                    </span>
                    <span>
                      <small>Classificação</small>
                      <b>{form.family ? "Livre" : "Consulte"}</b>
                    </span>
                    <span>
                      <small>Tipo</small>
                      <b>{form.registration ? "Inscrição" : "Portas abertas"}</b>
                    </span>
                  </div>
                  {form.mapEnabled && (
                    <span className="free-pill">
                      {form.mapConfirmed ? "No mapa da cidade" : "Mapa — confirmar local"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
          {submitError && (
            <p className="publish-form-alert" role="alert">
              {submitError}
            </p>
          )}
          <div className="form-footer">
            {step > 1 ? (
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setSubmitError(null);
                  setStep(step - 1);
                }}
              >
                Voltar
              </button>
            ) : (
              <span />
            )}
            <button
              className="primary-button publish-submit-button"
              type="submit"
              disabled={submitting}
            >
              {submitting
                ? coverFile
                  ? "Enviando foto e evento…"
                  : "Enviando evento…"
                : step === 3
                  ? isEdit
                    ? "Salvar alterações"
                    : "Enviar"
                  : "Continuar"}{" "}
              {!submitting && <Icon name="arrow" size={17} />}
            </button>
          </div>
        </form>
        <aside className="publish-aside">
          <div>
            <Icon name="sparkles" />
            <h3>Dicas para uma boa publicação</h3>
            <ul>
              <li>Use um título claro e direto.</li>
              <li>Escolha uma foto bem iluminada.</li>
              <li>Revise data, horário e endereço.</li>
              <li>Informe como participar.</li>
            </ul>
          </div>
          <p>Ao publicar, você concorda com as diretrizes da comunidade VIVA.</p>
        </aside>
      </main>
      <CoverCropModal
        open={coverCropOpen}
        file={coverCropFile}
        onClose={closeCoverCrop}
        onConfirm={applyCroppedCover}
      />
      {successOpen && (
        <div
          className="auth-overlay publish-sent-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-sent-title"
        >
          <div className="auth-modal publish-sent-modal">
            <button
              type="button"
              className="auth-close"
              aria-label="Fechar"
              onClick={() => closeSuccess("home")}
            >
              <Icon name="close" size={18} />
            </button>
            <span className="publish-sent-icon">
              <Icon name="check" size={28} />
            </span>
            <h2 id="publish-sent-title">{isEdit ? "Evento atualizado" : "Evento enviado"}</h2>
            <p>
              {isEdit ? (
                <>As alterações foram salvas. Confira como o evento aparece na plataforma.</>
              ) : (
                <>
                  Recebemos sua publicação. Ela ficará em <b>aprovação</b> antes de aparecer para todo
                  mundo — você já pode conferir como ficou na plataforma.
                </>
              )}
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => closeSuccess(isEdit ? "dashboard" : "home")}
            >
              {isEdit ? "Voltar ao painel" : "Ver na home"}
            </button>
            {!isEdit && (
              <button type="button" className="text-link" onClick={() => closeSuccess("again")}>
                Publicar outro evento
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function truncateDashboardEventTitle(title: string, maxLen = 34) {
  const t = title.trim();
  if (t.length <= maxLen) return t;
  return `${t.slice(0, maxLen - 1)}…`;
}

function dashboardEventStatusLabel(status: EventItem["status"] | undefined) {
  if (status === "pending_approval") return "Aguardando aprovação";
  if (status === "rejected") return "Rejeitado";
  return "Publicado";
}

function dashboardEventStatusShort(status: EventItem["status"] | undefined) {
  if (status === "pending_approval") return "Pendente";
  if (status === "rejected") return "Rejeitado";
  return "Publicado";
}

function dashboardEventStatusClass(status: EventItem["status"] | undefined) {
  if (status === "pending_approval") return " pending";
  if (status === "rejected") return " rejected";
  return "";
}

function Dashboard({
  go,
  user,
  open,
  onEdit,
  refreshKey,
  onBannerActivated,
}: {
  go: (p: Page) => void;
  user: ApiUser | null;
  open: (e: EventItem) => void;
  onEdit: (e: EventItem) => void;
  refreshKey: number;
  onBannerActivated?: () => void;
}) {
  const [tab, setTab] = useState("Visão geral");
  const [myEvents, setMyEvents] = useState<EventItem[]>([]);
  const [myBannerBoosts, setMyBannerBoosts] = useState<HomeBannerBoost[]>([]);
  const [promoteEvent, setPromoteEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    if (!user) {
      setMyEvents([]);
      setMyBannerBoosts([]);
      return;
    }
    void fetchMyEvents()
      .then(({ events: list }) => setMyEvents(list))
      .catch(() => setMyEvents([]));
    void fetchMyHomeBannerBoosts()
      .then(({ boosts }) => setMyBannerBoosts(boosts))
      .catch(() => setMyBannerBoosts([]));
  }, [user, refreshKey]);

  const eventOnBanner = (eventId: string) =>
    myBannerBoosts.some((b) => b.kind === "event" && b.eventId === eventId);

  const publishedCount = myEvents.filter((e) => e.status === "published").length;
  const pendingCount = myEvents.filter((e) => e.status === "pending_approval").length;
  const totalGoingCount = myEvents.reduce((sum, e) => sum + (e.goingCount ?? 0), 0);
  const displayName = user?.professionalProfile?.businessName ?? user?.name ?? "Organizador";
  const recentEvents = myEvents.length > 0 ? myEvents : [];

  return (
    <main className="dashboard-page shell">
      <div className="dashboard-head">
        <div>
          <span className="overline">PAINEL PROFISSIONAL</span>
          <h1>Olá, {displayName.split(" ")[0]}</h1>
          <p>Acompanhe a presença do seu negócio no VIVA.</p>
        </div>
        <button type="button" className="primary-button dashboard-create-btn" onClick={() => go("publish")}>
          <Icon name="plus" className="dashboard-create-btn__icon" strokeWidth={2.25} />
          <span className="dashboard-create-btn__label">Criar evento</span>
        </button>
      </div>
      <nav className="dashboard-tabs">
        {["Visão geral", "Meus eventos", "Desempenho", "Meu estabelecimento"].map((x) => (
          <button className={tab === x ? "active" : ""} key={x} onClick={() => setTab(x)}>
            {x}
          </button>
        ))}
      </nav>
      {tab === "Visão geral" ? (
        <>
          <div className="metric-grid">
            <Metric
              icon="calendar"
              value={String(publishedCount).padStart(2, "0")}
              label="Eventos publicados"
              delta={`${pendingCount} aguardando aprovação`}
            />
            <Metric
              icon="user"
              value={String(totalGoingCount)}
              label="Quero ir (seus eventos)"
              delta="Confirmados na plataforma"
            />
            <Metric icon="heart" value="146" label="Eventos salvos" delta="+12% no período" />
            <Metric icon="share" value="39" label="Compartilhamentos" delta="+8% no período" />
          </div>
          <div className="dashboard-grid">
            <section className="chart-card">
              <div>
                <h2>Alcance das publicações</h2>
                <select>
                  <option>Últimos 30 dias</option>
                </select>
              </div>
              <div className="fake-chart">
                {[32, 48, 39, 60, 55, 78, 71, 92, 82, 96, 88, 110].map((h, i) => (
                  <i style={{ height: `${h}px` }} key={i} />
                ))}
              </div>
              <div className="chart-legend">
                <span>18 JUN</span>
                <span>HOJE</span>
              </div>
            </section>
            <section className="plan-card">
              <span>PLANO PROFISSIONAL</span>
              <h2>Seu perfil está ganhando visibilidade</h2>
              <p>3 de 8 publicações utilizadas neste mês.</p>
              <div>
                <i />
              </div>
              <button onClick={() => go("plans")}>
                Conhecer outros planos <Icon name="arrow" size={16} />
              </button>
            </section>
          </div>
          <section className="manage-card">
            <div>
              <h2>Eventos recentes</h2>
              <button onClick={() => setTab("Meus eventos")}>Gerenciar todos</button>
            </div>
            <div className="event-table">
              {recentEvents.length === 0 ? (
                <p className="demo-note">Você ainda não publicou eventos. Crie o primeiro!</p>
              ) : (
                recentEvents.slice(0, 5).map((e) => {
                  const statusClass = `event-table-status${dashboardEventStatusClass(e.status)}`;
                  return (
                    <div className="event-table-row" key={e.id}>
                      <div className="event-table-thumb">
                        <EventImage image={e.image} imageUrl={e.imageUrl} />
                        <em
                          className={`${statusClass} event-table-status-overlay`}
                          title={dashboardEventStatusLabel(e.status)}
                        >
                          <span className="event-table-status-short">
                            {dashboardEventStatusShort(e.status)}
                          </span>
                          <span className="event-table-status-full">
                            {dashboardEventStatusLabel(e.status)}
                          </span>
                        </em>
                      </div>
                      <span className="event-table-title">
                        <span className="event-table-title-row">
                          <b className="event-table-title-text" title={e.title}>
                            {truncateDashboardEventTitle(e.title)}
                          </b>
                          <span className="event-table-actions">
                            <button
                              type="button"
                              className="event-table-icon-btn"
                              aria-label="Editar evento"
                              onClick={() => onEdit(e)}
                            >
                              <Icon name="pen" size={16} strokeWidth={2} />
                            </button>
                            {eventOnBanner(e.id) ? (
                              <span
                                className="event-table-icon-btn event-table-icon-btn--live"
                                title="No banner da Home"
                              >
                                <Icon name="sparkles" size={16} strokeWidth={2} />
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="event-table-icon-btn"
                                aria-label="Destaque no banner"
                                onClick={() => setPromoteEvent(e)}
                              >
                                <Icon name="sparkles" size={16} strokeWidth={2} />
                              </button>
                            )}
                          </span>
                        </span>
                        <small>
                          {e.day} · {e.time}
                          {e.status === "published" ? (
                            <>
                              {" "}
                              ·{" "}
                              <span className="event-table-going-count">
                                {e.goingCount ?? 0}{" "}
                                {(e.goingCount ?? 0) === 1 ? "quero ir" : "querem ir"}
                              </span>
                            </>
                          ) : null}
                        </small>
                      </span>
                      <em className={`${statusClass} event-table-status-inline`}>
                        {dashboardEventStatusLabel(e.status)}
                      </em>
                      <span className="table-views" title={e.place}>
                        <Icon name="pin" size={15} aria-hidden /> {e.place}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </>
      ) : tab === "Meus eventos" ? (
        <section className="manage-card">
          <div>
            <h2>Meus eventos</h2>
            <button type="button" className="primary-button" onClick={() => go("publish")}>
              Novo evento
            </button>
          </div>
          {myEvents.length === 0 ? (
            <p className="demo-note">Nenhum evento enviado ainda.</p>
          ) : (
            <ul className="dashboard-event-manage-list">
              {myEvents.map((e) => (
                <li key={e.id}>
                  <EventCard event={e} onOpen={() => open(e)} />
                  {e.status === "rejected" && e.rejectionReason && (
                    <p className="dashboard-rejection-note" role="status">
                      <strong>Rejeitado:</strong> {e.rejectionReason}. Edite e envie novamente.
                    </p>
                  )}
                  {e.status === "published" && (
                    <p className="dashboard-event-going-stat">
                      <Icon name="user" size={15} aria-hidden />
                      <strong>{e.goingCount ?? 0}</strong>{" "}
                      {(e.goingCount ?? 0) === 1
                        ? "pessoa marcou quero ir"
                        : "pessoas marcaram quero ir"}
                    </p>
                  )}
                  <div className="dashboard-event-manage-actions">
                    <button type="button" className="outline-button" onClick={() => onEdit(e)}>
                      Editar
                    </button>
                    {eventOnBanner(e.id) ? (
                      <span className="event-table-banner-live">No banner da Home</span>
                    ) : (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => setPromoteEvent(e)}
                      >
                        Destaque no banner
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <div className="empty-tab">
          <Icon
            name={tab === "Desempenho" ? "chart" : "building"}
            size={36}
          />
          <h2>{tab}</h2>
          <p>Esta área está pronta para receber os recursos de gestão na próxima etapa.</p>
          <button type="button" className="outline-button" onClick={() => go("publish")}>
            Publicar um evento
          </button>
        </div>
      )}
      <EventBannerPromoteModal
        open={Boolean(promoteEvent)}
        event={promoteEvent}
        onClose={() => setPromoteEvent(null)}
        onActivated={(boost) => {
          setMyBannerBoosts((prev) => [boost, ...prev.filter((b) => b.id !== boost.id)]);
          onBannerActivated?.();
        }}
      />
    </main>
  );
}

function Metric({
  icon,
  value,
  label,
  delta,
}: {
  icon: string;
  value: string;
  label: string;
  delta: string;
}) {
  return (
    <div className="metric">
      <span>
        <Icon name={icon} />
      </span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
        <small>{delta}</small>
      </div>
    </div>
  );
}

function Plans() {
  const plans = [
    {
      name: "Gratuito",
      price: "R$ 0",
      text: "Para começar a divulgar",
      items: ["Perfil básico", "2 publicações por mês", "Informações essenciais"],
    },
    {
      name: "Profissional",
      price: "R$ 49",
      text: "Para quem publica sempre",
      items: [
        "8 publicações por mês",
        "Perfil personalizado",
        "Estatísticas básicas",
        "Ferramentas de divulgação",
      ],
      popular: true,
    },
    {
      name: "Destaque",
      price: "R$ 99",
      text: "Para alcançar mais pessoas",
      items: [
        "Publicações ilimitadas",
        "Eventos em evidência",
        "Destaque na página inicial",
        "Publicações patrocinadas",
      ],
    },
    {
      name: "Premium",
      price: "R$ 179",
      text: "Para marcas e grandes agendas",
      items: [
        "Todos os recursos",
        "Estatísticas avançadas",
        "Relatórios comerciais",
        "Suporte prioritário",
      ],
    },
  ];
  return (
    <>
      <PageHero
        eyebrow="PLANOS VIVA"
        title="Mais alcance para quem faz acontecer"
        text="Escolha o plano que acompanha o ritmo do seu negócio. Sem cobrança nesta demonstração."
      />
      <main className="shell page-body">
        <div className="billing">
          <span>Mensal</span>
          <i>
            <b />
          </i>
          <span>
            Anual <small>2 meses grátis</small>
          </span>
        </div>
        <div className="plans-grid">
          {plans.map((p) => (
            <article className={`plan ${p.popular ? "popular" : ""}`} key={p.name}>
              {p.popular && <span className="popular-tag">MAIS ESCOLHIDO</span>}
              <h2>{p.name}</h2>
              <p>{p.text}</p>
              <strong>
                {p.price}
                <small>/mês</small>
              </strong>
              <button className={p.popular ? "primary-button" : "outline-button"}>
                {p.name === "Gratuito" ? "Começar grátis" : "Escolher plano"}
              </button>
              <hr />
              {p.items.map((x) => (
                <div className="plan-feature" key={x}>
                  <Icon name="check" size={16} /> {x}
                </div>
              ))}
            </article>
          ))}
        </div>
        <p className="demo-note">
          Planos demonstrativos. Nenhuma cobrança ou pagamento será processado.
        </p>
      </main>
    </>
  );
}

function Profile({
  go,
  user,
  onSave,
  onSetAvatar,
  onRemoveAvatar,
  onLogout,
}: {
  go: (p: Page) => void;
  user: ApiUser;
  onSave: (data: { name: string; city: string }) => Promise<void>;
  onSetAvatar: (file: File) => Promise<void>;
  onRemoveAvatar: () => Promise<void>;
  onLogout: () => void;
}) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.city);
  const [notifications, setNotifications] = useState(
    () => localStorage.getItem(NOTIFICATIONS_PREF_KEY) !== "off",
  );
  const [notifyHint, setNotifyHint] = useState<string | null>(null);
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  useEffect(() => {
    setName(user.name);
    setCity(user.city);
  }, [user.name, user.city]);

  const save = async () => {
    await onSave({ name, city });
    setEditing(false);
  };

  const toggleNotifications = async () => {
    const next = !notifications;
    setNotifyHint(null);
    if (next) {
      setNotificationsPreference(true);
      const ensured = await ensureNotificationsForUser({ requirePreference: true });
      if (!ensured.ok) {
        setNotificationsPreference(false);
        setNotifyHint(
          ensureNotificationsPreferenceMessage(ensured) ??
            "Não foi possível ativar notificações neste dispositivo.",
        );
        return;
      }
      setNotifications(true);
      return;
    }
    await removePushSubscriptionFromServer();
    setNotificationsPreference(false);
    setNotifications(false);
  };

  const onPickAvatar = async (file: File | undefined) => {
    if (!file) return;
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      await onSetAvatar(file);
      setAvatarMenuOpen(false);
      setAvatarError(null);
    } catch (e) {
      setAvatarError(e instanceof Error ? e.message : "Não foi possível enviar a foto");
      setAvatarMenuOpen(true);
    } finally {
      setAvatarBusy(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const removePhoto = async () => {
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      await onRemoveAvatar();
      setAvatarMenuOpen(false);
    } catch (e) {
      setAvatarError(e instanceof Error ? e.message : "Não foi possível remover a foto");
    } finally {
      setAvatarBusy(false);
    }
  };

  const openAvatarFilePicker = () => {
    setAvatarError(null);
    setAvatarMenuOpen(false);
    avatarInputRef.current?.click();
  };

  return (
    <main className="shell profile-page">
      <section className="user-card">
        <div className="user-avatar-wrap">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="user-avatar user-avatar--photo" />
          ) : (
            <div className="user-avatar">{initials || "VI"}</div>
          )}
          <button
            type="button"
            className="user-avatar-change"
            disabled={avatarBusy}
            aria-label="Editar foto do perfil"
            aria-haspopup="dialog"
            onClick={() => {
              setAvatarError(null);
              setAvatarMenuOpen(true);
            }}
          >
            <Icon name="pen" size={11} strokeWidth={2} />
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            className="visually-hidden"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
            onChange={(e) => void onPickAvatar(e.target.files?.[0])}
          />
        </div>
        {avatarMenuOpen && (
          <div
            className="profile-avatar-overlay"
            role="presentation"
            onClick={() => !avatarBusy && setAvatarMenuOpen(false)}
          >
            <div
              className="profile-avatar-menu"
              role="dialog"
              aria-modal="true"
              aria-labelledby="profile-avatar-menu-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="profile-avatar-menu-close"
                aria-label="Fechar"
                disabled={avatarBusy}
                onClick={() => setAvatarMenuOpen(false)}
              >
                <Icon name="close" size={16} />
              </button>
              <h3 id="profile-avatar-menu-title">Foto do perfil</h3>
              <button
                type="button"
                className="profile-avatar-menu-action"
                disabled={avatarBusy}
                onClick={openAvatarFilePicker}
              >
                <Icon name="upload" size={18} />
                {user.avatarUrl ? "Alterar foto" : "Adicionar foto"}
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  className="profile-avatar-menu-action profile-avatar-menu-action--danger"
                  disabled={avatarBusy}
                  onClick={() => void removePhoto()}
                >
                  <Icon name="close" size={18} />
                  Remover foto
                </button>
              )}
              {avatarError && (
                <p className="profile-avatar-menu-error" role="alert">
                  {avatarError}
                </p>
              )}
            </div>
          </div>
        )}
        <button
          type="button"
          className="outline-button user-card-edit"
          onClick={() => (editing ? void save() : setEditing(true))}
        >
          {editing ? "Salvar alterações" : "Editar perfil"}
        </button>
        <div className="user-card-identity">
          {editing ? (
            <>
              <input
                className="profile-edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
              />
              <input
                className="profile-edit-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Sua cidade"
              />
            </>
          ) : (
            <>
              <h1>{user.name}</h1>
              <p>{user.email}</p>
              <span>
                <Icon name="pin" size={15} /> {user.city}
              </span>
            </>
          )}
        </div>
      </section>
      <div className="profile-layout profile-layout-simple">
        <section className="settings-card">
          <h2>Configurações</h2>
          <div className="settings-menu settings-menu-static">
            <div className="settings-row">
              <Icon name="user" />
              <div>
                <small>Dados de cadastro</small>
                <span>{user.name}</span>
                <span className="settings-muted">{user.email}</span>
              </div>
            </div>
            <button type="button" className="settings-row" onClick={() => void toggleNotifications()}>
              <Icon name="bell" />
              <div>
                <small>Notificações</small>
                <span>{notifications ? "Ativadas" : "Desativadas"}</span>
                {notifyHint && (
                  <span className="settings-muted" style={{ display: "block", marginTop: 4 }}>
                    {notifyHint}
                  </span>
                )}
              </div>
              <span className={`settings-toggle ${notifications ? "on" : ""}`} aria-hidden />
            </button>
            <div className="settings-row">
              <Icon name="pin" />
              <div>
                <small>Cidade</small>
                <span>{editing ? city : user.city}</span>
              </div>
            </div>
          </div>
        </section>
        <aside>
          <button type="button" className="pro-profile" onClick={() => go("dashboard")}>
            <span>
              <Icon name="building" />
            </span>
            <div>
              <b>Mudar para perfil profissional</b>
              <p>Publique e gerencie seus eventos</p>
            </div>
            <Icon name="chevron" />
          </button>
          {user.isAdmin && (
            <button type="button" className="pro-profile" onClick={() => go("moderation")}>
              <span>
                <Icon name="settings" />
              </span>
              <div>
                <b>Moderação de eventos</b>
                <p>Aprovar ou rejeitar publicações pendentes</p>
              </div>
              <Icon name="chevron" />
            </button>
          )}
          <button type="button" className="outline-button profile-logout" onClick={onLogout}>
            Sair da conta
          </button>
        </aside>
      </div>
    </main>
  );
}

function Footer({ go }: { go: (p: Page) => void }) {
  return (
    <footer>
      <div className="shell footer-inner">
        <div>
          <VivaLogo inverse />
          <p>
            Tudo o que acontece na sua cidade,
            <br />
            em um só lugar.
          </p>
        </div>
        <div>
          <b>Descobrir</b>
          <button onClick={() => go("explore")}>Explorar eventos</button>
          <button onClick={() => go("agenda")}>Minha agenda</button>
          <button onClick={() => go("public")}>Agenda Pública</button>
        </div>
        <div>
          <b>Para organizadores</b>
          <button onClick={() => go("publish")}>Publicar evento</button>
          <button onClick={() => go("dashboard")}>Painel profissional</button>
          <button onClick={() => go("plans")}>Planos</button>
        </div>
        <div>
          <b>VIVA Limoeiro</b>
          <p>
            Projeto demonstrativo
            <br />
            Limoeiro do Norte — CE
          </p>
        </div>
      </div>
      <div className="shell footer-bottom">
        © 2025 VIVA. Protótipo demonstrativo.<span>Termos · Privacidade · Ajuda</span>
      </div>
    </footer>
  );
}

export default function App() {
  const auth = useAuth();
  const { events, loading: eventsLoading, error: eventsError, reload: reloadEvents } = useEvents();
  const { establishments, loading: establishmentsCatalogLoading, error: establishmentsError, reload: reloadEstablishments } =
    useEstablishments();
  const savedState = useSavedEvents(auth.role);
  useReminderNotifications(auth.role, savedState.savedItems);

  useEffect(() => {
    if (auth.role === "visitor") return;
    if (!notificationsPreferenceOn() || getNotificationPermission() !== "granted") return;
    void syncPushSubscriptionWithServer().catch(() => {});
  }, [auth.role]);

  const [page, setPage] = useState<Page>("welcome");
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingPage, setPendingPage] = useState<Page | null>(null);
  const [pendingSave, setPendingSave] = useState<string | null>(null);
  const [pendingReminder, setPendingReminder] = useState(false);
  const [pendingGoing, setPendingGoing] = useState<string | null>(null);
  const [creatorId, setCreatorId] = useState<string | null>(null);
  const [selected, setSelected] = useState<EventItem | null>(null);
  const [previous, setPrevious] = useState<Page>("home");
  const [query, setQuery] = useState("");
  const { matches: matchedEstablishments, loading: establishmentsSearchLoading } =
    useEstablishmentSearch(query, establishments, establishmentsCatalogLoading);
  const establishmentsLoading = establishmentsCatalogLoading || establishmentsSearchLoading;
  const homeBoostsState = useHomeBoosts();
  const [publishEditEvent, setPublishEditEvent] = useState<EventItem | null>(null);
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("event");
    if (!eventId) return;
    void loadEventById(eventId)
      .then((event) => {
        setSelected(event);
        setPage("details");
        params.delete("event");
        const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
        window.history.replaceState({}, "", next);
      })
      .catch(() => {});
  }, []);

  const go = (p: Page) => {
    if (auth.role === "visitor" && ["publish", "profile", "dashboard", "moderation"].includes(p)) {
      setPendingPage(p);
      setAuthOpen(true);
      return;
    }
    if (p === "moderation" && !auth.user?.isAdmin) {
      setPage("profile");
      return;
    }
    if (p === "home") {
      setQuery("");
    }
    if (page === "publish" && p !== "publish") {
      setPublishEditEvent(null);
    }
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const open = (event: EventItem) => {
    setPrevious(page);
    setSelected(event);
    if (auth.role === "visitor") {
      setPage("details");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    go("details");
  };

  const openCreator = (id: string) => {
    if (page !== "details") setPrevious(page);
    setCreatorId(id);
    setPage("creator");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleFavorite = async (id: string): Promise<boolean> => {
    if (auth.role === "visitor") {
      setPendingSave(id);
      setPendingReminder(false);
      setAuthOpen(true);
      return false;
    }
    await savedState.toggleFavorite(id);
    return true;
  };

  const toggleReminder = async (id: string): Promise<boolean> => {
    if (auth.role === "visitor") {
      setPendingSave(id);
      setPendingReminder(true);
      setAuthOpen(true);
      return false;
    }
    const enabling = !savedState.hasReminder(id);
    if (enabling) {
      const ensured = await ensureNotificationsForUser({ requirePreference: false });
      if (!ensured.ok) {
        throw new Error(
          ensureNotificationsPreferenceMessage(ensured) ??
            "Permita notificações no celular para usar lembretes.",
        );
      }
      setNotificationsPreference(true);
    }
    await savedState.toggleReminder(id);
    return true;
  };

  const afterAuth = async () => {
    await savedState.reload();
    if (pendingSave) {
      try {
        if (pendingReminder) {
          const ensured = await ensureNotificationsForUser({ requirePreference: false });
          if (ensured.ok) {
            setNotificationsPreference(true);
            await saveEvent(pendingSave, { reminderEnabled: true });
          }
        } else {
          await saveEvent(pendingSave);
        }
        await savedState.reload();
      } catch {
        /* ignore */
      }
      setPendingSave(null);
      setPendingReminder(false);
    }
    if (pendingGoing) {
      try {
        const goingState = await markEventGoing(pendingGoing);
        window.dispatchEvent(
          new CustomEvent(GOING_CHANGED_EVENT, {
            detail: {
              eventId: pendingGoing,
              count: goingState.count,
              going: goingState.going,
            },
          }),
        );
      } catch {
        /* ignore */
      }
      setPendingGoing(null);
    }
    if (pendingPage) {
      setPage(pendingPage);
      setPendingPage(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const completeAuth = () => {
    setAuthOpen(false);
    void afterAuth();
  };

  const handleLogin = async (email: string, password: string) => {
    await auth.login(email, password);
    completeAuth();
  };

  const handleRegister = async (input: RegisterInput) => {
    await auth.register(input);
    completeAuth();
  };

  const handleGoogleLogin = async (credential: string) => {
    await auth.loginGoogle(credential);
    completeAuth();
  };

  return (
    <div className="app">
      {page !== "welcome" && (
        <Header
          page={page}
          go={go}
          query={query}
          setQuery={setQuery}
          role={auth.role}
          avatarUrl={auth.user?.avatarUrl}
        />
      )}
      {eventsError && (
        <ApiBanner message={eventsError} onRetry={() => void reloadEvents()} />
      )}
      {establishmentsError && (
        <ApiBanner message={establishmentsError} onRetry={() => void reloadEstablishments()} />
      )}
      {page === "welcome" && <HeroScreen onExplore={() => go("home")} />}
      {page === "home" && (
        <Home
          events={events}
          homeBoosts={homeBoostsState.boosts}
          matchedEstablishments={matchedEstablishments}
          establishmentsLoading={establishmentsLoading}
          go={go}
          open={open}
          onOpenEstablishment={openCreator}
          onOpenBoostCreator={openCreator}
          query={query}
          setQuery={setQuery}
        />
      )}
      {page === "explore" && (
        <Explore
          events={events}
          matchedEstablishments={matchedEstablishments}
          establishmentsLoading={establishmentsLoading}
          open={open}
          onOpenEstablishment={openCreator}
          query={query}
          setQuery={setQuery}
          eventsLoading={eventsLoading}
        />
      )}
      {page === "agenda" && (
        <MyAgenda events={events} open={open} go={go} loading={eventsLoading} role={auth.role} />
      )}
      {page === "public" && <PublicAgenda events={events} open={open} />}
      {page === "details" && (
        <Details
          event={selected}
          events={events}
          back={() => go(previous)}
          saved={selected ? savedState.savedIds.includes(selected.id) : false}
          reminder={selected ? savedState.hasReminder(selected.id) : false}
          remindAt={selected ? savedState.getRemindAt(selected.id) : null}
          onToggleFavorite={async () => {
            if (!selected) return false;
            return toggleFavorite(selected.id);
          }}
          onToggleReminder={async () => {
            if (!selected) return false;
            return toggleReminder(selected.id);
          }}
          onOpenCreator={openCreator}
          onNeedAuthForGoing={() => {
            if (selected) {
              setPendingGoing(selected.id);
              setAuthOpen(true);
            }
          }}
          open={open}
        />
      )}
      {page === "creator" && creatorId && (
        <CreatorProfile
          creatorId={creatorId}
          back={() => go(previous)}
          open={open}
          viewerUserId={auth.user?.id}
          viewerRole={auth.role}
          onBoostActivated={() => void homeBoostsState.reload()}
        />
      )}
      {page === "publish" && (
        <Publish
          go={go}
          editEvent={publishEditEvent}
          onEditDone={() => setPublishEditEvent(null)}
          onPublished={() => {
            void reloadEvents();
            setDashboardRefreshKey((k) => k + 1);
          }}
        />
      )}
      {page === "dashboard" && (
        <Dashboard
          go={go}
          user={auth.user}
          open={open}
          refreshKey={dashboardRefreshKey}
          onEdit={(e) => {
            setPublishEditEvent(e);
            go("publish");
          }}
          onBannerActivated={() => {
            void homeBoostsState.reload();
            setDashboardRefreshKey((k) => k + 1);
          }}
        />
      )}
      {page === "plans" && <Plans />}
      {page === "moderation" && auth.user?.isAdmin && (
        <ModerationPanel back={() => go("profile")} open={open} />
      )}
      {page === "profile" && auth.user && (
        <Profile
          go={go}
          user={auth.user}
          onSave={async (data) => {
            await auth.updateProfile(data);
            void reloadEvents();
          }}
          onSetAvatar={async (file) => {
            await auth.setAvatar(file);
          }}
          onRemoveAvatar={async () => {
            await auth.removeAvatar();
          }}
          onLogout={() => {
            auth.logout();
            setPage("home");
          }}
        />
      )}
      {page !== "welcome" && page !== "details" && page !== "dashboard" && <Footer go={go} />}
      {page !== "welcome" && page !== "details" && <MobileNav page={page} go={go} />}
      {authOpen && (
        <AuthModal
          onClose={() => {
            setAuthOpen(false);
            setPendingPage(null);
            setPendingSave(null);
            setPendingReminder(false);
          }}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onGoogleLogin={handleGoogleLogin}
        />
      )}
    </div>
  );
}
