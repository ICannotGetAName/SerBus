import { clockTime } from "../utils/format.js";
import { useNow } from "../utils/hooks.js";

export default function TopBar() {
  const now = useNow(10000);
  return (
    <div className="statusbar" aria-hidden="true">
      <span>{clockTime(now)}</span>
      <span className="island" />
      <svg width="47" height="12" viewBox="0 0 47 12">
        <path d="M0 11V8h3v3h1V6h3v5h1V3h3v8h1V1h3v10z" fill="currentColor" />
        <path d="M18 3Q23-1 28 3m-9 2q4-3 8 0m-6 2q2-2 4 0" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="23" cy="9" r="1" />
        <rect x="31" y="2" width="13" height="8" rx="2" fill="none" stroke="currentColor" />
        <rect x="33" y="4" width="9" height="4" rx="1" />
        <path d="M46 4v4" stroke="currentColor" />
      </svg>
    </div>
  );
}
