type LogoProps = { size?: number };

/** Original MeghDrive mark: solid teal cloud with a white M. */
export default function Logo({ size = 36 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="MeghDrive logo"
    >
      <path
        d="M46.5 50.5h-29a12.5 12.5 0 0 1-1.6-24.9A17 17 0 0 1 48.6 20a14.5 14.5 0 0 1-2.1 30.5Z"
        fill="#0F766E"
      />
      <path
        d="M22 42V27.5l10 9 10-9V42"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
