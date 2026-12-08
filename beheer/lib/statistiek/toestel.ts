/** Bot- en toestelherkenning uit de user agent. De user agent zelf wordt nooit bewaard. */
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|python-requests|curl|wget|httpclient|axios|node-fetch|go-http|phantom|selenium|puppeteer|playwright/i;

export function isBot(ua: string): boolean {
  return !ua.trim() || BOT.test(ua);
}

export function toestelVan(ua: string): "mobiel" | "tablet" | "desktop" {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return "mobiel";
  return "desktop";
}
