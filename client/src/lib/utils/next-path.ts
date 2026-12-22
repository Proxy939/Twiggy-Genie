/** The `?next=` path to return to after signing in. Same-site paths only ("//host" would leave the site). */
export function safeNext() {
  const next = new URLSearchParams(location.search).get("next");
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/home";
}
