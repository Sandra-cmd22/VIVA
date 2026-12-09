import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "../Icon";
import type { EventItem } from "../types/event";

function EventImage({
  image,
  imageUrl,
  className = "",
}: {
  image: number;
  imageUrl?: string | null;
  className?: string;
}) {
  if (imageUrl) {
    return <img src={imageUrl} alt="" className={`event-image event-image-photo ${className}`} />;
  }
  return (
    <div
      className={`event-image image-${image % 6} ${className}`}
      role="img"
      aria-label=""
    />
  );
}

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

export function HomeSpotlightCarousel({
  events,
  onOpen,
  className = "",
}: {
  events: EventItem[];
  onOpen: (e: EventItem) => void;
  className?: string;
}) {
  const slides = useMemo(() => pickSpotlightEvents(events), [events]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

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
    if (slides.length < 2 || paused) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const timer = window.setInterval(() => go(index + 1), 5500);
    return () => window.clearInterval(timer);
  }, [slides.length, index, paused, go]);

  if (slides.length === 0) return null;

  const active = slides[index]!;

  return (
    <section
      className={`home-spotlight ${className}`.trim()}
      aria-roledescription="carrossel"
      aria-label="Próximos eventos na cidade"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
      }}
    >
      <div className="home-spotlight-frame">
        <div
          className="home-spotlight-track"
          style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
        >
          {slides.map((event) => {
            const today = isEventToday(event);
            const { dayNum, month } = spotlightCalendarParts(event);
            return (
            <article
              key={event.id}
              className="home-spotlight-slide"
              aria-hidden={event.id !== active.id}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(event)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen(event);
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
            {slides.map((event, i) => (
              <button
                key={event.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`${event.title}, slide ${i + 1} de ${slides.length}`}
                className={i === index ? "is-active" : ""}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}