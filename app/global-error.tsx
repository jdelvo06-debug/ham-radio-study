"use client";
import "./style.css";
import Recovery from "./error";
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>Recovery · Ham Radio Study Buddy</title>
      </head>
      <body
        style={{
          background: "var(--bg)",
          color: "var(--fg)",
          fontFamily: "sans-serif",
        }}
      >
        <main
          style={{ margin: "5vh auto", padding: "1rem", maxWidth: "44rem" }}
        >
          <Recovery retry={retry} />
        </main>
      </body>
    </html>
  );
}
