"use client";

import { useEffect, useRef } from "react";

export default function Mailvoorbeeld({ titel, html }: { titel: string; html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;

    const observer = new ResizeObserver(() => {
      const hoogte = element.contentDocument?.body.offsetHeight;
      if (hoogte) element.style.height = `${hoogte}px`;
    });

    const observeer = () => {
      observer.disconnect();
      const body = element.contentDocument?.body;
      if (body) observer.observe(body);
    };

    observeer();
    element.addEventListener("load", observeer);
    return () => {
      observer.disconnect();
      element.removeEventListener("load", observeer);
    };
  }, [html]);

  return (
    <iframe
      ref={frame}
      title={titel}
      srcDoc={html}
      sandbox="allow-same-origin"
      loading="lazy"
      className="block h-[420px] w-full rounded-lg border border-[var(--lijn)] bg-[#14140e]"
    />
  );
}
