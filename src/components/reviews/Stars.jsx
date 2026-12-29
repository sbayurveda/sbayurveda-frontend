import { Star } from "lucide-react";

// Read-only stars, or a picker when onPick is given.
export default function Stars({ value = 0, size = 14, onPick, label = "Rating" }) {
  return (
    <div className="flex items-center gap-1" role={onPick ? "radiogroup" : "img"} aria-label={onPick ? label : `${value} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => {
        const on = i < value;
        const star = <Star size={size} className={on ? "fill-amber-400 text-amber-400" : "fill-gray-200 text-gray-200"} />;
        return onPick ? (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i + 1}
            aria-label={`${i + 1} star${i ? "s" : ""}`}
            onClick={() => onPick(i + 1)}
            className="p-1 -m-0.5"
          >
            {star}
          </button>
        ) : (
          <span key={i}>{star}</span>
        );
      })}
    </div>
  );
}
