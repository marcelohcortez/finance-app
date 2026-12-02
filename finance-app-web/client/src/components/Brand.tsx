import markDark from "@/assets/morrow-mark-dark.svg";
import markLight from "@/assets/morrow-mark-light.svg";

// The Morrow logo: the mark and the "morrow" wordmark. `onDark` picks the mark colours that read on a
// dark background (the sidebar); everywhere else the page is light.
export default function Brand({ onDark = false, label = "Morrow" }: { onDark?: boolean; label?: string }) {
  return (
    <div className="brand-lockup" aria-label={label}>
      <img src={onDark ? markDark : markLight} alt="" className="brand-mark" />
      <span className="brand-wordmark">morrow</span>
    </div>
  );
}
