import type { SoftwareOs } from '../data/releases';

interface PlatformLogoProps {
  os: SoftwareOs;
  className?: string;
}

/**
 * Crisp brand marks for macOS, Windows, Linux, Android, and iOS.
 */
export function PlatformLogo({ os, className = 'w-5 h-5' }: PlatformLogoProps) {
  switch (os) {
    case 'windows':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          fill="none"
        >
          <path d="M2 3.5L11 2.2V11.2H2V3.5Z" fill="#0078D4" />
          <path d="M12.2 2L22 0.6V11.2H12.2V2Z" fill="#0078D4" />
          <path d="M2 12.4H11V21.5L2 20.2V12.4Z" fill="#0078D4" />
          <path d="M12.2 12.4H22V23L12.2 21.6V12.4Z" fill="#0078D4" />
        </svg>
      );

    case 'macos':
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${className} text-[var(--text-primary)]`}
          aria-hidden="true"
          fill="currentColor"
        >
          <path d="M15.17 3.8c.74-.9 1.24-2.14 1.1-3.39-1.07.05-2.36.71-3.12 1.6-.68.78-1.28 2.04-1.12 3.25 1.19.09 2.4-.57 3.14-1.46ZM18.71 12.46c-.03-2.99 2.44-4.43 2.55-4.5-1.39-2.03-3.55-2.31-4.32-2.34-1.82-.19-3.58 1.09-4.51 1.09-.94 0-2.37-1.07-3.91-1.04-2 .03-3.85 1.16-4.88 2.96-2.09 3.63-.53 9 1.49 11.93.99 1.43 2.17 3.04 3.72 2.98 1.49-.06 2.06-.96 3.87-.96 1.81 0 2.33.96 3.91.93 1.61-.03 2.63-1.46 3.61-2.9 1.14-1.66 1.61-3.27 1.64-3.35-.04-.02-3.14-1.21-3.17-4.8Z" />
        </svg>
      );

    case 'linux':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          fill="none"
        >
          {/* Head & Body (Tux silhouette) */}
          <path
            d="M12 1.5C9.3 1.5 7.9 3.6 8.1 6.3C8.2 7.5 7.6 8.7 6.5 10.2C5.2 12 4.3 14.3 4.8 16.9C5.1 18.6 6.2 20 7.6 20.6C8.8 21.1 10.4 21.4 12 21.4C13.6 21.4 15.2 21.1 16.4 20.6C17.8 20 18.9 18.6 19.2 16.9C19.7 14.3 18.8 12 17.5 10.2C16.4 8.7 15.8 7.5 15.9 6.3C16.1 3.6 14.7 1.5 12 1.5Z"
            fill="#1F2937"
            stroke="#475569"
            strokeWidth="0.8"
          />
          {/* White belly */}
          <path
            d="M12 8.7C9.6 8.7 7.8 11.7 7.8 15.2C7.8 18 9.6 19.8 12 19.8C14.4 19.8 16.2 18 16.2 15.2C16.2 11.7 14.4 8.7 12 8.7Z"
            fill="#F8FAFC"
          />
          {/* Eyes */}
          <ellipse cx="10.2" cy="5.2" rx="1.15" ry="1.45" fill="#FFFFFF" />
          <ellipse cx="13.8" cy="5.2" rx="1.15" ry="1.45" fill="#FFFFFF" />
          <circle cx="10.45" cy="5.35" r="0.55" fill="#0F172A" />
          <circle cx="13.55" cy="5.35" r="0.55" fill="#0F172A" />
          {/* Beak */}
          <path d="M9.7 6.8C10.9 6.2 13.1 6.2 14.3 6.8C13.6 8.1 12.7 8.7 12 8.7C11.3 8.7 10.4 8.1 9.7 6.8Z" fill="#F59E0B" />
          {/* Feet */}
          <path d="M6.4 21.1C6.2 20.1 7.4 19.5 8.8 19.8C10.1 20.1 10.7 21.1 10.3 21.9C9.7 22.5 6.7 22.3 6.4 21.1Z" fill="#F59E0B" />
          <path d="M17.6 21.1C17.8 20.1 16.6 19.5 15.2 19.8C13.9 20.1 13.3 21.1 13.7 21.9C14.3 22.5 17.3 22.3 17.6 21.1Z" fill="#F59E0B" />
        </svg>
      );

    case 'android':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          fill="none"
        >
          {/* Antennae */}
          <path
            d="M7.6 5.2L5.9 2.6M16.4 5.2L18.1 2.6"
            stroke="#3DDC84"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          {/* Head */}
          <path
            d="M5.2 10.5C5.2 6.9 8.2 4.3 12 4.3C15.8 4.3 18.8 6.9 18.8 10.5H5.2Z"
            fill="#3DDC84"
          />
          {/* Eyes */}
          <circle cx="9.2" cy="7.8" r="0.95" fill="#0F172A" />
          <circle cx="14.8" cy="7.8" r="0.95" fill="#0F172A" />
          {/* Body */}
          <path
            d="M5.2 11.7H18.8V18.2C18.8 19.1 18.1 19.8 17.2 19.8H16V22C16 22.7 15.4 23.2 14.7 23.2C14 23.2 13.4 22.7 13.4 22V19.8H10.6V22C10.6 22.7 10 23.2 9.3 23.2C8.6 23.2 8 22.7 8 22V19.8H6.8C5.9 19.8 5.2 19.1 5.2 18.2V11.7Z"
            fill="#3DDC84"
          />
          {/* Arms */}
          <rect x="2.2" y="11.7" width="2.1" height="6.2" rx="1.05" fill="#3DDC84" />
          <rect x="19.7" y="11.7" width="2.1" height="6.2" rx="1.05" fill="#3DDC84" />
        </svg>
      );

    case 'ios':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          fill="none"
        >
          {/* Apple iOS App Icon rounded square + stylized iOS App Store 'A' frame */}
          <rect x="1.5" y="1.5" width="21" height="21" rx="5.2" fill="#0A84FF" />
          {/* Apple silhouette / iOS mobile mark inside badge */}
          <path
            d="M12.05 6.4L7.1 15.2M11.95 6.4L16.9 15.2M8.4 13.3H15.6"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7.1" cy="17.3" r="0.85" fill="#FFFFFF" opacity="0.85" />
          <circle cx="16.9" cy="17.3" r="0.85" fill="#FFFFFF" opacity="0.85" />
        </svg>
      );
  }
}
