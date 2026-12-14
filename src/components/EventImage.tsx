import { eventCoverUrl } from "../lib/eventCovers";

export function EventImage({
  image,
  imageUrl,
  className = "",
  alt = "",
}: {
  image: number;
  imageUrl?: string | null;
  className?: string;
  alt?: string;
}) {
  const src = eventCoverUrl(image, imageUrl);
  return (
    <img src={src} alt={alt} className={`event-image event-image-photo ${className}`.trim()} />
  );
}