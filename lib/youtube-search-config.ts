// Only this dedicated, website-restricted Google key may be sent to a browser.
// A malformed setting must not silently reroute a user's query to the server.
export function browserSearchKey(): string | undefined {
  const key = process.env.YOUTUBE_BROWSER_API_KEY?.trim();
  if (!key) return undefined;
  return /^AIza[A-Za-z0-9_-]{35}$/.test(key) ? key : '';
}
