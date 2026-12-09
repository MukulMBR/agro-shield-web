export function CropIcon({ cropId, className = 'h-7 w-7' }: { cropId: string; className?: string }) {
  switch (cropId) {
    case 'mango':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M22 6 C26 4, 30 7, 26 12 C23 11, 21 9, 22 6 Z" fill="#15803D" />
          <path
            d="M21 10 C30 10, 32 22, 24 30 C19 35, 11 33, 10 26 C9 19, 13 10, 21 10 Z"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="1.5"
          />
          <path d="M16 15 C14 19, 14 23, 16 26" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path
            d="M11 28 C16 32, 27 28, 31 15 C32 12, 30 9, 28 10 C25 18, 18 23, 10 24 C8 25, 9 27, 11 28 Z"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="1.5"
          />
          <path
            d="M8 22 C13 25, 22 21, 26 10"
            stroke="#854D0E"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );
    case 'citrus':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="22" r="11.5" fill="#FB923C" stroke="#C2410C" strokeWidth="1.5" />
          <path d="M20 10 C23 6, 28 7, 27 11 C24 12, 21 11, 20 10 Z" fill="#16A34A" />
          <circle cx="16" cy="18" r="1.4" fill="#FED7AA" />
          <circle cx="22" cy="17" r="1.1" fill="#FED7AA" />
        </svg>
      );
    case 'paddy':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M14 33 C15 24, 18 16, 24 8" stroke="#15803D" strokeWidth="2" strokeLinecap="round" fill="none" />
          <ellipse cx="21" cy="13" rx="2.5" ry="4" transform="rotate(-25 21 13)" fill="#EAB308" />
          <ellipse cx="25" cy="16" rx="2.5" ry="4" transform="rotate(20 25 16)" fill="#CA8A04" />
          <ellipse cx="18" cy="19" rx="2.5" ry="4" transform="rotate(-30 18 19)" fill="#EAB308" />
          <ellipse cx="22" cy="22" rx="2.5" ry="4" transform="rotate(25 22 22)" fill="#CA8A04" />
        </svg>
      );
    case 'chilli':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M22 7 C23 9, 22 11, 20 12" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path
            d="M17 12 C23 11, 27 15, 25 22 C23 28, 17 33, 12 33 C14 29, 16 25, 16 20 C16 16, 15 13, 17 12 Z"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="1.5"
          />
          <path d="M20 16 C20 20, 19 24, 17 27" stroke="#FCA5A5" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path
            d="M13 24 C10 20, 12 14, 17 14 C19 14, 21 16, 22 15 C24 14, 27 15, 28 19 C30 24, 25 29, 21 28 C19 27, 17 29, 13 24 Z"
            fill="#D97706"
            stroke="#92400E"
            strokeWidth="1.5"
          />
          <path d="M16 19 H24 M17 23 H23" stroke="#FEF3C7" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
  }
}
