import { headers } from "next/headers";

export async function StructuredData({
  data,
}: {
  data: Record<string, unknown>;
}) {
  const nonce = (await headers()).get("x-nonce");
  if (!nonce) return null;
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          ...data,
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
