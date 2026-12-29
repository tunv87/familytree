/**
 * Line icons for the home screen (QA 3.1). Emoji look different on every phone, and 📅 shows
 * "July 17" on iPhones, which confused people looking for a lunar calendar.
 */
import type { ReactNode } from 'react';

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** a calendar page with a crescent moon: âm dương lịch */
export const IconCalendar = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4" />
    <path d="M14.5 13.2a3 3 0 1 0 0 5.6 3.6 3.6 0 0 1 0-5.6z" />
  </Svg>
);

/** a family tree: one couple, three children */
export const IconTree = () => (
  <Svg>
    <rect x="9" y="3" width="6" height="4" rx="1.2" />
    <rect x="2.5" y="16" width="5" height="4" rx="1.2" />
    <rect x="9.5" y="16" width="5" height="4" rx="1.2" />
    <rect x="16.5" y="16" width="5" height="4" rx="1.2" />
    <path d="M12 7v5M5 16v-4h14v4M12 12v4" />
  </Svg>
);

export const IconPeople = () => (
  <Svg>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c.6-3.4 3-5.4 6-5.4s5.4 2 6 5.4" />
    <circle cx="17" cy="9" r="2.4" />
    <path d="M16.5 14.6c2.3.2 4 1.8 4.5 4.4" />
  </Svg>
);

export const IconInvite = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m4 7 8 6 8-6" />
  </Svg>
);

export const IconPlus = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </Svg>
);

/** a stack of books: the families opened or made on this device */
export const IconBooks = () => (
  <Svg>
    <rect x="4" y="4" width="4.5" height="16" rx="1" />
    <rect x="10" y="4" width="4.5" height="16" rx="1" />
    <path d="m16.4 5.2 3.9-1 3 14.6-3.9 1z" transform="translate(-2.2 0.4)" />
  </Svg>
);

/** an open book with an eye: look at the sample family */
export const IconSample = () => (
  <Svg>
    <path d="M12 6.5C9.8 5 6.7 4.6 3 5v13c3.7-.4 6.8 0 9 1.5 2.2-1.5 5.3-1.9 9-1.5V5c-3.7-.4-6.8 0-9 1.5z" />
    <path d="M12 6.5v13" />
  </Svg>
);
