import type { SVGProps } from "react";

export type AnimatedIconName =
  | "play-pause"
  | "download"
  | "theme"
  | "search"
  | "send"
  | "unlock";

interface AnimatedIconProps extends SVGProps<SVGSVGElement> {
  name: AnimatedIconName;
  active?: boolean;
}

export default function AnimatedIcon({
  name,
  active = false,
  className = "",
  ...props
}: AnimatedIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`animated-icon animated-icon--${name}${active ? " is-active" : ""} ${className}`}
      {...props}
    >
      {name === "play-pause" && (
        <>
          <path className="icon-play" d="M8 5.8c0-.8.9-1.3 1.6-.9l9 5.2a1 1 0 0 1 0 1.8l-9 5.2A1.05 1.05 0 0 1 8 16.2V5.8Z" fill="currentColor" stroke="none" />
          <path className="icon-pause" d="M8 6v12M16 6v12" />
        </>
      )}
      {name === "download" && (
        <>
          <circle className="download-ring" cx="12" cy="12" r="10" />
          <path className="download-arrow" d="M12 5v9m-3.5-3.5L12 14l3.5-3.5M7.5 18h9" />
          <path className="download-tick" d="m7.5 12.5 3 3 6-6" />
        </>
      )}
      {name === "theme" && (
        <>
          <circle className="theme-sun" cx="12" cy="12" r="3.5" />
          <path className="theme-rays" d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          <path className="theme-moon" d="M19.4 15.1A7.5 7.5 0 0 1 8.9 4.6 7.5 7.5 0 1 0 19.4 15.1Z" />
        </>
      )}
      {name === "search" && (
        <>
          <circle className="search-lens" cx="10.8" cy="10.8" r="6.4" />
          <path className="search-handle" d="m15.5 15.5 5 5" />
          <path className="search-clear search-clear-one" d="m8.5 8.5 4.6 4.6" />
          <path className="search-clear search-clear-two" d="m13.1 8.5-4.6 4.6" />
        </>
      )}
      {name === "send" && (
        <>
          <path className="send-plane" d="m21 3-7.2 18-3.6-7.2L3 10.2 21 3Zm-10.8 10.8L21 3" />
          <path className="send-plane-next" d="m21 3-7.2 18-3.6-7.2L3 10.2 21 3Zm-10.8 10.8L21 3" />
        </>
      )}
      {name === "unlock" && (
        <>
          <rect x="4" y="10" width="16" height="11" rx="2" />
          <path className="unlock-shackle" d="M8 10V7a4 4 0 1 1 8 0" />
          <circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}
