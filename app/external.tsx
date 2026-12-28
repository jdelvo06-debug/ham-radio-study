import { ArrowUpRight } from "lucide-react";
export const links = [
  ["Drone Wire", "https://dronewire.org/"],
  [
    "Monthly support on Patreon",
    "https://www.patreon.com/cw/drone_wire/membership",
  ],
  ["One-time tip on Stripe", "https://buy.stripe.com/3cI7sN96vbQef1ydIA3AY00"],
];
export function External({ items }: { items: string[][] }) {
  return (
    <div className="actions">
      {items.map(([title, url]) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          {title} <ArrowUpRight aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
