interface LoadingSpinnerProps {
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

export default function LoadingSpinner({
  label = "Loading...",
  size = "md",
  className = "",
}: LoadingSpinnerProps) {
  const spinnerSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-2 text-sm text-charcoal/60 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block ${spinnerSize} animate-spin rounded-full border-2 border-slate-200 border-t-gold motion-reduce:animate-none`}
      />
      <span>{label}</span>
    </span>
  );
}
