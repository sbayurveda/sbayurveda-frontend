import { Check } from "lucide-react";

const STAGES = ["Confirmed", "Shipped", "Delivered"];
// Any other status (cancelled, refunded, payment pending...) isn't a step on
// the way to the customer, so it keeps its plain label instead.
const REACHED = { processing: 0, shipped: 1, delivered: 2, completed: 2 };

export const hasStages = (status) => status in REACHED;

export default function OrderStages({ status }) {
  if (!hasStages(status)) return null;
  const reached = REACHED[status];
  return (
    <ol className="flex max-w-md isolate" aria-label="Order progress">
      {STAGES.map((name, i) => {
        const done = i <= reached;
        return (
          <li key={name} aria-current={i === reached ? "step" : undefined} className="relative flex-1 flex flex-col items-center">
            {i > 0 && (
              <span aria-hidden="true" className={`absolute top-[11px] right-1/2 w-full h-0.5 ${done ? "bg-ayur-green" : "bg-gray-200"}`} />
            )}
            <span className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center ${done ? "bg-ayur-green text-white" : "bg-white border-2 border-gray-200"}`}>
              {done && <Check size={13} strokeWidth={3} aria-hidden="true" />}
            </span>
            <span className={`text-xs mt-1 ${i === reached ? "font-semibold text-ayur-green-dark" : done ? "text-gray-600" : "text-gray-500"}`}>{name}</span>
          </li>
        );
      })}
    </ol>
  );
}
