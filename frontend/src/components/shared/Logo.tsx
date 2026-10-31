import React from "react";
import Link from "next/link";

interface LogoProps {
  variant?: "dark" | "light" | "blue";
  showWordmark?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function Logo({
  variant = "dark",
  showWordmark = true,
  className = "",
  size = "md",
}: LogoProps) {
  const textColor =
    variant === "light"
      ? "#FFFFFF"
      : variant === "blue"
      ? "#325FEB"
      : "#03005B";

  const heights = {
    sm: { h: 32, icon: 28, textAr: 15, textEn: 11 },
    md: { h: 42, icon: 38, textAr: 19, textEn: 13 },
    lg: { h: 56, icon: 50, textAr: 25, textEn: 17 },
  };

  const { h, icon, textAr, textEn } = heights[size];

  return (
    <Link
      href="/"
      className={`inline-flex items-center gap-3 select-none transition-opacity hover:opacity-95 ${className}`}
      aria-label="Qest Awfar Home"
    >
      {/* Wordmark (Arabic + English) */}
      {showWordmark && (
        <div className="flex flex-col items-end leading-tight text-right">
          <span
            className="font-bold tracking-tight"
            style={{ color: textColor, fontSize: `${textAr}px` }}
          >
            قسط أوفر
          </span>
          <span
            className="font-semibold tracking-wide"
            style={{
              color: textColor,
              fontSize: `${textEn}px`,
              opacity: variant === "light" ? 0.9 : 0.85,
            }}
          >
            Qest Awfar
          </span>
        </div>
      )}

      {/* Brand Icon (Stylized Q in Orange/Red #FF3E1B) */}
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="flex-shrink-0"
      >
        {/* Outer stylized rounded Q frame */}
        <path
          d="M 20 10 
             L 75 10 
             C 86 10, 95 19, 95 30 
             L 95 65 
             C 95 76, 86 85, 75 85 
             L 45 85 
             L 30 96 
             C 26 99, 20 96, 20 90 
             L 20 85 
             L 25 85 
             C 14 85, 5 76, 5 65 
             L 5 30 
             C 5 19, 14 10, 25 10 Z"
          fill="#FF3E1B"
        />
        {/* Inner white cut/space to give the distinctive shape */}
        <rect
          x="26"
          y="28"
          width="48"
          height="34"
          rx="12"
          fill={variant === "light" && !showWordmark ? "#03005B" : "#FFFFFF"}
        />
        {/* Small trademark circle */}
        <circle cx="85" cy="18" r="4.5" fill="#FF3E1B" />
        <circle cx="85" cy="18" r="3" fill="#FFFFFF" />
      </svg>
    </Link>
  );
}

