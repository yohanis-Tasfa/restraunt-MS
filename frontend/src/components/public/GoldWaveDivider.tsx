import { useId } from "react";

interface GoldWaveDividerProps {
  className?: string;
}

export default function GoldWaveDivider({ className = "" }: GoldWaveDividerProps) {
  const gradientId = useId();

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 sm:h-16 overflow-hidden opacity-80 dark:opacity-95 ${className}`}
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#eab308" stopOpacity="0.9" />
            <stop offset="28%" stopColor="#b45309" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#eab308" stopOpacity="0" />
            <stop offset="72%" stopColor="#b45309" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#eab308" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path
          d="M0,20 C240,120 480,120 720,115 C960,120 1200,120 1440,20 L1440,120 L0,120 Z"
          fill={`url(#${gradientId})`}
        />
        <path
          d="M0,48 C260,124 480,124 720,118 C960,124 1180,124 1440,48"
          fill="none"
          stroke="#facc15"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
