import { useEffect, useRef, useState } from "react";
import PublicLayout from "../../components/PublicLayout";
import Reveal from "../../components/Reveal";
import SectionHeading from "../../components/ui/SectionHeading";

const facebookVideos = [
  {
    title: "Sky Vision Infra Reel",
    url: "https://www.facebook.com/watch/?v=1141212942029416",
  },
  {
    title: "Sky Vision Infra video 2",
    url: "https://www.facebook.com/watch/?v=1726826399160836",
  },
  {
    title: "Sky Vision Infra video 3",
    url: "https://www.facebook.com/watch/?v=1178574664663827",
  },
];

declare global {
  interface Window {
    FB?: {
      XFBML: {
        parse: (root?: HTMLElement) => void;
      };
    };
  }
}

export default function WhatsNew() {
  const [selectedVideo, setSelectedVideo] = useState<(typeof facebookVideos)[number] | null>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedVideo) return;

    const container = videoContainerRef.current;
    if (!container) return;

    document.body.style.overflow = "hidden";
    const parseVideo = () => window.FB?.XFBML.parse(container);
    const scriptId = "facebook-jssdk";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (window.FB) {
      parseVideo();
    } else if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.defer = true;
      script.src = "https://connect.facebook.net/en_US/sdk.js#xfbml=1&version=v3.2";
      script.addEventListener("load", parseVideo);
      document.body.appendChild(script);
    } else {
      script.addEventListener("load", parseVideo);
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedVideo(null);
    };
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = "";
      script?.removeEventListener("load", parseVideo);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedVideo]);

  return (
    <PublicLayout>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            center
            eyebrow="Follow Our Progress"
            title="What’s New"
            subtitle="Select a video to watch it in the player."
          />
        </Reveal>
        <Reveal>
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {facebookVideos.map((video, index) => (
              <button
                key={video.url}
                type="button"
                onClick={() => setSelectedVideo(video)}
                aria-label={`Play ${video.title}`}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lifted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
              >
                <span className="relative flex aspect-video items-center justify-center overflow-hidden bg-gradient-to-br from-navy via-slate-700 to-gold">
                  <span className="absolute inset-0 bg-black/15 transition group-hover:bg-black/5" />
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-white/70 bg-white/20 text-white shadow-lg backdrop-blur-sm transition duration-300 group-hover:scale-110 group-hover:bg-white/30">
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 h-7 w-7 fill-current">
                      <path d="M8 5.8c0-.8.9-1.3 1.6-.9l9 5.2a1 1 0 0 1 0 1.8l-9 5.2A1.05 1.05 0 0 1 8 16.2V5.8Z" />
                    </svg>
                  </span>
                  <span className="absolute bottom-3 left-3 rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    Facebook video {index + 1}
                  </span>
                </span>
                <span className="block px-4 py-3 font-semibold text-navy">{video.title}</span>
              </button>
            ))}
          </div>
        </Reveal>
      </section>

      {selectedVideo && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedVideo(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedVideo.title}
            className="relative w-full max-w-3xl animate-zoomIn overflow-hidden rounded-2xl bg-white p-3 shadow-2xl motion-reduce:animate-none sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-navy sm:text-lg">{selectedVideo.title}</h2>
              <button
                type="button"
                onClick={() => setSelectedVideo(null)}
                aria-label="Close video"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-700 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                ×
              </button>
            </div>
            <div id="fb-root" />
            <div ref={videoContainerRef} className="mx-auto flex justify-center overflow-hidden rounded-xl bg-black">
              <div
                className="fb-video"
                data-href={selectedVideo.url}
                data-width="720"
                data-show-text="false"
                data-allowfullscreen="true"
                data-autoplay="true"
              >
                <div className="fb-xfbml-parse-ignore">
                  <blockquote cite={selectedVideo.url}>
                    <a href={selectedVideo.url} target="_blank" rel="noreferrer">
                      Watch this video on Facebook
                    </a>
                  </blockquote>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
