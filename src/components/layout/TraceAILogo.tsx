export function TraceAILogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#18181B" />
      <circle
        cx="12.5"
        cy="12.5"
        r="5.25"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <circle cx="12.5" cy="12.5" r="1.75" fill="#4F46E5" />
      <path
        d="M16.5 16.5L21 21"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
