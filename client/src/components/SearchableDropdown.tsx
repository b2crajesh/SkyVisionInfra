import { useEffect, useRef, useState } from "react";
import LoadingSpinner from "./ui/LoadingSpinner";
import AnimatedIcon from "./AnimatedIcon";

export interface DropdownOption {
  id: string;
  label: string;
}

interface SearchableDropdownProps {
  label: string;
  placeholder?: string;
  fetchOptions: (query: string) => Promise<DropdownOption[]>;
  onSelect: (option: DropdownOption | null) => void;
  value?: DropdownOption | null;
  error?: string;
  debounceMs?: number;
}

export default function SearchableDropdown({
  label,
  placeholder = "Search...",
  fetchOptions,
  onSelect,
  value,
  error,
  debounceMs = 300,
}: SearchableDropdownProps) {
  const [query, setQuery] = useState(value?.label ?? "");
  const [options, setOptions] = useState<DropdownOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.label ?? "");
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleChange = (val: string) => {
    setQuery(val);
    onSelect(null);
    setOpen(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      setLoading(true);
      try {
        const results = await fetchOptions(val);
        setOptions(results);
      } finally {
        setLoading(false);
      }
    }, debounceMs);
  };

  return (
    <div className="mb-4" ref={containerRef}>
      <label className="mb-1 block text-sm font-medium text-charcoal">
        {label}
      </label>
      <div className="relative">
        <input
          className={`w-full rounded-xl border bg-white px-3 py-2.5 pr-10 text-sm text-navy shadow-sm transition placeholder:text-charcoal/40 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20 ${
            error ? "border-red-500" : "border-slate-200"
          }`}
          placeholder={placeholder}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => handleChange(e.target.value)}
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => handleChange("")}
            className="absolute inset-y-0 right-2 flex w-8 items-center justify-center text-charcoal/55 hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            <AnimatedIcon name="search" active className="h-4 w-4" />
          </button>
        ) : (
          <span className="pointer-events-none absolute inset-y-0 right-2 flex w-8 items-center justify-center text-charcoal/45">
            <AnimatedIcon name="search" className="h-4 w-4" />
          </span>
        )}
        {open && (
          <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-black/10 bg-white shadow-lg">
            {loading && (
              <div className="px-3 py-2">
                <LoadingSpinner label="Searching..." size="sm" />
              </div>
            )}
            {!loading && options.length === 0 && (
              <div className="px-3 py-2 text-sm text-charcoal/50">
                No matches found.
              </div>
            )}
            {!loading &&
              options.map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-lightbg"
                  onClick={() => {
                    onSelect(opt);
                    setQuery(opt.label);
                    setOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
