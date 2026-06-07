export function WaveIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 28c3 0 4-10 8-10s5 18 9 18 5-22 9-22 4 12 8 12 4-6 6-6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ControllerIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14 16h20a8 8 0 0 1 8 8v2a6 6 0 0 1-10.5 4l-1.7-2H18.2l-1.7 2A6 6 0 0 1 6 26v-2a8 8 0 0 1 8-8z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M14 23v4M12 25h4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="23" r="1.6" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="36" cy="27" r="1.6" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

export function ChatBubbleIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10 22c0-6.6 6.3-12 14-12s14 5.4 14 12-6.3 12-14 12c-1.7 0-3.3-.2-4.8-.7L12 36l1.6-5.6C11.4 28.2 10 25.2 10 22z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M24 28.2c-.7-.7-2.6-2-4-3.4-1.6-1.6-2.4-2.9-2.4-4.3 0-1.7 1.3-3 3-3 1 0 2 .5 2.6 1.3l.8 1 .8-1c.6-.8 1.6-1.3 2.6-1.3 1.7 0 3 1.3 3 3 0 1.4-.8 2.7-2.4 4.3-1.4 1.4-3.3 2.7-4 3.4z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
