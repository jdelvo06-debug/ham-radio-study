import { ArrowUpRight } from "lucide-react";
export const links = [
  ["Drone Wire", "https://dronewire.org/"],
  ["Patreon", "https://www.patreon.com/cw/drone_wire/membership"],
  ["Support via Stripe", "https://buy.stripe.com/3cI7sN96vbQef1ydIA3AY00"],
];
export function External({ items }: { items: string[][] }) {
  return (
    <div className="actions">
      {items.map(([title, url]) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          {title} <ArrowUpRight />
        </a>
      ))}
    </div>
  );
}
