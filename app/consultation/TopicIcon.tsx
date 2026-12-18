import type { TopicId } from "./booking";

const paths: Record<TopicId, React.ReactNode> = {
  diabetes: (
    <>
      <path d="M24 6c6 8 11 14 11 20a11 11 0 0 1-22 0c0-6 5-12 11-20Z" />
      <path d="M19 28a5 5 0 0 0 5 5" />
    </>
  ),
  thyroid: (
    <>
      <path d="M24 14v6" />
      <path d="M24 20c-2-4-6-7-10-6-4 2-4 9-1 14 3 4 8 5 11 2" />
      <path d="M24 20c2-4 6-7 10-6 4 2 4 9 1 14-3 4-8 5-11 2" />
      <path d="M21 30h6" />
    </>
  ),
  weight: (
    <>
      <rect x="8" y="10" width="32" height="28" rx="8" />
      <path d="M16 22a8 8 0 0 1 16 0" />
      <path d="m24 22 4-4" />
    </>
  ),
  pcos: (
    <>
      <circle cx="24" cy="24" r="12" />
      <circle cx="20" cy="21" r="2.5" />
      <circle cx="28" cy="22" r="2" />
      <circle cx="23" cy="29" r="2" />
      <path d="M24 36v6M20 40h8" />
    </>
  ),
  bone: (
    <>
      <path d="M15 33 33 15" />
      <path d="M33 15a4 4 0 1 1 4-5 4 4 0 1 1-1 7" />
      <path d="M15 33a4 4 0 1 1-4 5 4 4 0 1 1 1-7" />
    </>
  ),
  other: (
    <>
      <circle cx="24" cy="24" r="15" />
      <path d="M19.5 20a4.5 4.5 0 1 1 6.5 4c-1.5.8-2 1.7-2 3.5" />
      <circle cx="24" cy="32.5" r="0.8" fill="currentColor" />
    </>
  ),
};

export default function TopicIcon({ id, className }: { id: TopicId; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {paths[id]}
    </svg>
  );
}
