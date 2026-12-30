import type { ChangeEvent, InputHTMLAttributes } from "react";
import AnimatedIcon from "./AnimatedIcon";

interface AnimatedSearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  value: string;
  onChange: (value: string) => void;
  containerClassName?: string;
}

export default function AnimatedSearchInput({
  value,
  onChange,
  className = "",
  containerClassName = "",
  ...props
}: AnimatedSearchInputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value);
  const hasValue = value.length > 0;

  return (
    <span className={`relative block ${containerClassName}`}>
      <input
        {...props}
        type="search"
        value={value}
        onChange={handleChange}
        className={`${className} pr-10`}
      />
      {hasValue ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute inset-y-0 right-2 flex w-8 items-center justify-center text-charcoal/55 transition hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
        >
          <AnimatedIcon name="search" active className="h-4 w-4" />
        </button>
      ) : (
        <span className="pointer-events-none absolute inset-y-0 right-2 flex w-8 items-center justify-center text-charcoal/45">
          <AnimatedIcon name="search" className="h-4 w-4" />
        </span>
      )}
    </span>
  );
}
