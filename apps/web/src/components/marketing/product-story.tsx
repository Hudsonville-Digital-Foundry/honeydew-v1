import Image from "next/image";
import Link from "next/link";
import { HomePulse } from "./home-pulse";
import { MaterialIcon } from "./material-icon";

interface ProductStoryProps {
  readonly title: string;
  readonly body: string;
  readonly bullets?: readonly string[];
  readonly chips?: readonly string[];
  readonly link?: { readonly label: string; readonly href: string };
  readonly image: { readonly src: string; readonly alt: string };
  readonly glow: string;
  readonly imagePosition: "left" | "right";
  readonly className?: string;
}

export function ProductStory({
  title,
  body,
  bullets,
  chips,
  link,
  image,
  glow,
  imagePosition,
  className,
}: ProductStoryProps) {
  const textOnLeft = imagePosition === "right";

  return (
    <div
      className={`mx-auto grid max-w-6xl grid-cols-1 items-center gap-20 px-6 md:grid-cols-2 ${className ?? ""}`}
    >
      <div className={textOnLeft ? "order-2 md:order-1" : "order-2"}>
        <h2 className="mb-6 text-4xl font-light text-aether-text tight-tracking">
          {title}
        </h2>
        <p className="mb-8 text-lg leading-relaxed font-light text-aether-text-muted">
          {body}
        </p>

        {bullets && (
          <ul className="space-y-4">
            {bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-center gap-3 text-sm font-light text-aether-text"
              >
                <HomePulse className="ml-1" />
                {bullet}
              </li>
            ))}
          </ul>
        )}

        {chips && (
          <div className="flex flex-wrap gap-3">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-white/40 glass-surface px-4 py-2 text-xs font-medium text-aether-text"
              >
                {chip}
              </span>
            ))}
          </div>
        )}

        {link && (
          <Link
            href={link.href}
            className="inline-flex items-center gap-2 font-medium text-aether-forest transition-transform hover:translate-x-2"
          >
            {link.label}
            <MaterialIcon name="arrow_forward" />
          </Link>
        )}
      </div>

      <div className={textOnLeft ? "relative order-1 md:order-2" : "relative order-1"}>
        <div
          aria-hidden
          className={`absolute inset-0 rounded-full bg-gradient-to-tr ${glow} opacity-50 blur-3xl`}
        />
        <Image
          src={image.src}
          alt={image.alt}
          width={1200}
          height={900}
          unoptimized
          className="relative z-10 rounded-2xl quiet-shadow"
        />
      </div>
    </div>
  );
}
