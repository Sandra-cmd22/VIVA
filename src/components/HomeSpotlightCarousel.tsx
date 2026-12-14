import { useCallback, useEffect, useMemo, useState } from "react";
import { EventImage } from "./EventImage";
import { Icon } from "../Icon";
import type { EventItem } from "../types/event";
import type { HomeBannerBoost } from "../types/homeBoost";

function nearestSort(events: EventItem[]) {
  return [...events].sort((a, b) => {
    const ta = a.startsAt ? new Date(a.startsAt).getTime() : Number.POSITIVE_INFINITY;
    const tb = b.startsAt ? new Date(b.startsAt).getTime() : Number.POSITIVE_INFINITY;
    return ta - tb;
  });
}

export function pickSpotlightEvents(events: EventItem[], limit = 6) {
  const sorted = nearestSort(events);
  const picked: EventItem[] = [];
  const categories = new Set<string>();

  for (const event of sorted) {
    if (picked.length >= limit) break;
    if (picked.length < 4 && categories.has(event.category) && picked.length > 0) continue;
    picked.push(event);
    categories.add(event.category);
  }
  for (const event of sorted) {
    if (picked.length >= limit) break;
    if (!picked.some((e) => e.id === event.id)) picked.push(event);
  }
  return picked;
}

const MONTHS_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

function isEventToday(event: EventItem) {
  const normalized = event.date.trim().toUpperCase();
  if (normalized === "HOJE") return true;
  if (event.startsAt) {
    const d = new Date(event.startsAt);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }
  return false;
}

function spotlightCalendarParts(event: EventItem) {
  if (event.startsAt) {
    const d = new Date(event.startsAt);
    return {
      dayNum: String(d.getDate()),
      month: MONTHS_SHORT_PT[d.getMonth()] ?? "—",
    };
  }
  const [dayNum = "", monthRaw = ""] = event.day.trim().split(/\s+/);
  if (dayNum && monthRaw) {
    const month =
      monthRaw.length >= 3
        ? `${monthRaw.charAt(0)}${monthRaw.slice(1, 3).toLowerCase()}`
        : monthRaw;
    return { dayNum, month };
  }
  const d = new Date();
  return { dayNum: String(d.getDate()), month: MONTHS_SHORT_PT[d.getMonth()] ?? "—" };
}

function boostEndsLabel(endsAt: string) {
  const end = new Date(endsAt);
  const day = end.getDate();
  const month = MONTHS_SHORT_PT[end.getMonth()] ?? "";
  return `Até ${day} ${month}`;
}

type SpotlightSlide =
  | { kind: "boost"; boost: HomeBannerBoost }
  | { kind: "event"; event: EventItem };

export function HomeSpotlightCarousel({
  events,
  boosts = [],
  onOpen,
  onOpenBoost,
  onOpenBoostEvent,
  className = "",
}: {
  events: EventItem[];
  boosts?: HomeBannerBoost[];
  onOpen: (e: EventItem) => void;
  onOpenBoost?: (creatorId: string) => void;
  onOpenBoostEvent?: (event: EventItem) => void;
  className?: string;
}) {
  const slides = useMemo<SpotlightSlide[]>(() => {
    const promoted = boosts.filter(
      (b) => (b.kind === "event" || Boolean(b.eventId)) && b.event,
    );
    const boostSlides: SpotlightSlide[] = promoted.map((boost) => ({ kind: "boost", boost }));
    if (boostSlides.length > 0) return boostSlides;
    const eventSlides = pickSpotlightEvents(events).map(
      (event): SpotlightSlide => ({ kind: "event", event }),
    );
    return eventSlides;
  }, [events, boosts]);

  const [index, setIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);

  const go = useCallback(
    (next: number) => {
      if (slides.length === 0) return;
      setIndex(((next % slides.length) + slides.length) % slides.length);
    },
    [slides.length],
  );

  useEffect(() => {
    setIndex(0);
  }, [slides]);

  useEffect(() => {
    if (slides.length < 2 || hoverPaused) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const timer = window.setInterval(() => go(index + 1), 5500);
    return () => window.clearInterval(timer);
  }, [slides.length, index, hoverPaused, go]);

  if (slides.length === 0) return null;

  const active = slides[index]!;
  const slideKey = active.kind === "boost" ? `boost-${active.boost.id}` : active.event.id;

  const openSlide = (slide: SpotlightSlide) => {
    if (slide.kind === "boost") {
      if (slide.boost.kind === "event" && slide.boost.event) {
        onOpenBoostEvent?.(slide.boost.event);
        onOpen(slide.boost.event);
        return;
      }
      onOpenBoost?.(slide.boost.creatorId);
      return;
    }
    onOpen(slide.event);
  };

  return (
    <section
      className={`home-spotlight ${className}`.trim()}
      aria-roledescription="carrossel"
      aria-label="Destaques na cidade"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setHoverPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHoverPaused(false);
      }}
    >
      <div className="home-spotlight-frame">
        <div
          className="home-spotlight-track"
          style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
        >
          {slides.map((slide) => {
            const key = slide.kind === "boost" ? slide.boost.id : slide.event.id;
            const isActive = key === slideKey;

            if (slide.kind === "boost") {
              const { boost } = slide;
              const isEventBoost = boost.kind === "event" && boost.event;
              const eventBoost = boost.event;
              return (
                <article
                  key={key}
                  className={`home-spotlight-slide home-spotlight-slide--boost${isEventBoost ? " home-spotlight-slide--event-boost" : ""}`}
                  aria-hidden={!isActive}
                  role="button"
                  tabIndex={0}
                  onClick={() => openSlide(slide)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openSlide(slide);
                    }
                  }}
                >
                  {isEventBoost && eventBoost ? (
                    <img
                      src={eventBoost.imageUrl ?? boost.bannerImageUrl}
                      alt=""
                      className="home-spotlight-media event-image-photo"
                      loading="eager"
                      decoding="async"
                    />
                  ) : (
                    <img
                      src={boost.bannerImageUrl}
                      alt=""
                      className="home-spotlight-media home-spotlight-media--boost"
                    />
                  )}
                  {isEventBoost && eventBoost && (
                    <div
                      className={`home-spotlight-cal${isEventToday(eventBoost) ? " home-spotlight-cal--today" : ""}`}
                      aria-hidden
                    >
                      <div className="home-spotlight-cal-head">
                        {spotlightCalendarParts(eventBoost).month}
                      </div>
                      <div className="home-spotlight-cal-body">
                        {isEventToday(eventBoost) ? "Hoje" : spotlightCalendarParts(eventBoost).dayNum}
                      </div>
                    </div>
                  )}
                  <div
                    className={
                      isEventBoost
                        ? "home-spotlight-shade"
                        : "home-spotlight-shade home-spotlight-shade--boost"
                    }
                  />
                  <div className="home-spotlight-content">
                    <span className="home-spotlight-category">
                      {boost.subtitle || (isEventBoost ? "Evento" : "Estabelecimento")}
                    </span>
                    <h2 className="home-spotlight-title">{boost.displayName}</h2>
                    <div className="home-spotlight-meta">
                      <p className="home-spotlight-when">
                        <Icon name="calendar" size={16} />
                        <span>
                          {isEventBoost && eventBoost
                            ? `${isEventToday(eventBoost) ? "Hoje" : eventBoost.day} · ${eventBoost.time}`
                            : `${boost.days} dias no banner · ${boostEndsLabel(boost.endsAt)}`}
                        </span>
                      </p>
                      <p className="home-spotlight-where">
                        <Icon name="pin" size={16} />
                        <span>{boost.city}</span>
                      </p>
                    </div>
                    {isEventBoost && eventBoost && (
                      <span className="price-tag price-tag--ticket home-spotlight-ticket">
                        <Icon name="ticket" size={13} weight="bold" className="price-tag-icon" />
                        <span className="price-tag-value">
                          {eventBoost.price === "Gratuito" ? "Gratuito" : eventBoost.price}
                        </span>
                      </span>
                    )}
                  </div>
                </article>
              );
            }

            const event = slide.event;
            const today = isEventToday(event);
            const { dayNum, month } = spotlightCalendarParts(event);
            return (
              <article
                key={key}
                className="home-spotlight-slide"
                aria-hidden={!isActive}
                role="button"
                tabIndex={0}
                onClick={() => openSlide(slide)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openSlide(slide);
                  }
                }}
              >
                <EventImage
                  image={event.image}
                  imageUrl={event.imageUrl}
                  className="home-spotlight-media"
                />
                <div
                  className={`home-spotlight-cal${today ? " home-spotlight-cal--today" : ""}`}
                  aria-label={today ? "Hoje" : `Data ${dayNum} de ${month}`}
                >
                  <div className="home-spotlight-cal-head">{month}</div>
                  <div className="home-spotlight-cal-body">{today ? "Hoje" : dayNum}</div>
                </div>
                <div className="home-spotlight-shade" />
                <div className="home-spotlight-content">
                  <span className="home-spotlight-category">{event.category}</span>
                  <h2 className="home-spotlight-title">{event.title}</h2>
                  <div className="home-spotlight-meta">
                    <p className="home-spotlight-when">
                      <Icon name="calendar" size={16} />
                      <span>
                        {today ? "Hoje" : event.day} · {event.time}
                      </span>
                    </p>
                    <p className="home-spotlight-where">
                      <Icon name="pin" size={16} />
                      <span>{event.place}</span>
                    </p>
                  </div>
                  <span className="price-tag price-tag--ticket home-spotlight-ticket">
                    <Icon name="ticket" size={13} weight="bold" className="price-tag-icon" />
                    <span className="price-tag-value">
                      {event.price === "Gratuito" ? "Gratuito" : event.price}
                    </span>
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {slides.length > 1 && (
          <div className="home-spotlight-dots" role="tablist" aria-label="Selecionar slide">
            {slides.map((slide, i) => {
              const label =
                slide.kind === "boost"
                  ? `${slide.boost.displayName}, slide ${i + 1} de ${slides.length}`
                  : `${slide.event.title}, slide ${i + 1} de ${slides.length}`;
              const dotKey = slide.kind === "boost" ? slide.boost.id : slide.event.id;
              return (
                <button
                  key={dotKey}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={label}
                  className={i === index ? "is-active" : ""}
                  onClick={() => setIndex(i)}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}