import { useEffect, useState } from "react";
import axios from "axios";
import { api } from "../lib/api";

interface MemberProfilePhotoProps {
  endpoint: string;
  hasPhoto?: boolean;
  initials: string;
  onUploaded: () => void;
  stretchToPanel?: boolean;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function MemberProfilePhoto({
  endpoint,
  hasPhoto = false,
  initials,
  onUploaded,
  stretchToPanel = false,
}: MemberProfilePhotoProps) {
  const [photoUrl, setPhotoUrl] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setPhotoUrl("");
    setImageFailed(false);
    setError("");

    if (hasPhoto) {
      api
        .get<{ url: string }>(`${endpoint}/photo`)
        .then(({ data }) => {
          if (active) setPhotoUrl(data.url);
        })
        .catch(() => {
          if (active) setError("Could not load the current photo.");
        });
    }

    return () => {
      active = false;
    };
  }, [endpoint, hasPhoto]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setError("");
    if (!ACCEPTED_TYPES.has(file.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("Photo must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const { data } = await api.post<{ url: string }>(`${endpoint}/photo`, file, {
        headers: { "Content-Type": file.type },
      });
      setPhotoUrl(data.url);
      setImageFailed(false);
      onUploaded();
    } catch (uploadError) {
      const message = axios.isAxiosError<{ message?: string }>(uploadError)
        ? uploadError.response?.data?.message
        : undefined;
      setError(message ?? "Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className={
        stretchToPanel
          ? "absolute inset-0"
          : "flex shrink-0 flex-col items-center gap-1.5"
      }
    >
      <div
        className={`flex items-center justify-center overflow-hidden rounded-md border-2 border-white/40 bg-white/10 text-2xl font-bold tracking-wide text-white shadow-soft ${
          stretchToPanel
            ? "absolute inset-0 rounded-none border-0 bg-slate-900/20 text-5xl shadow-none"
            : "h-[180px] w-[140px]"
        }`}
      >
        {photoUrl && !imageFailed ? (
          <img
            src={photoUrl}
            alt="Associate profile photo"
            className="h-full w-full object-cover object-center"
            onError={() => setImageFailed(true)}
          />
        ) : (
          initials
        )}
      </div>
      <label
        className={`cursor-pointer font-medium text-white hover:text-white ${
          stretchToPanel
            ? "absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/30 bg-navy/75 px-4 py-2 text-xs shadow-lg backdrop-blur transition-colors"
            : "text-xs underline underline-offset-2"
        }`}
      >
        {uploading ? "Uploading..." : hasPhoto ? "Change photo" : "Add photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={uploading}
          onChange={handleFileChange}
        />
      </label>
      {error && (
        <p
          role="alert"
          className={`text-center text-xs text-rose-100 ${
            stretchToPanel
              ? "absolute bottom-14 left-1/2 z-10 w-max max-w-[90%] -translate-x-1/2 rounded bg-red-950/75 px-3 py-2"
              : "max-w-40"
          }`}
        >
          {error}
        </p>
      )}
    </div>
  );
}
