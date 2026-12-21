import { jwtTimes } from "../../utils/jwt";

const gamePath = /^\/campaigns\/[\w-]+\/matches\/[\w-]+\/game\/?$/;
const key = "tableEntry";

export function loginPath(path: string): string {
  return gamePath.test(path) ? "/?mesa=" + encodeURIComponent(path) : "/";
}

export function tableDestination(search: string): string | null {
  const path = new URLSearchParams(search).get("mesa");
  return path && gamePath.test(path) ? path : null;
}

export function currentToken(): string | null {
  const raw = localStorage.getItem("token");
  return raw ? JSON.parse(raw)?.token ?? null : null;
}

export function clearEntry(): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // A preparação funciona mesmo quando o navegador bloqueia sessionStorage.
  }
}

export function saveEntry(match: string, user: string, token: string, until: string): void {
  try {
    const login = jwtTimes(token)?.login;
    sessionStorage.setItem(key, JSON.stringify({ match, user, login, until }));
  } catch {
    // Sem a referência, um reload prepara a entrada outra vez.
  }
}

export function resumeEntry(match: string, user: string, token: string): string | null {
  try {
    // Outra aba pode receber uma cópia do sessionStorage ao abrir pelo navegador.
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    if (nav?.type !== "reload") return null;
    const entry = JSON.parse(sessionStorage.getItem(key) ?? "null");
    // Outra aba pode ter renovado o JWT do mesmo login. Manter o prazo desta mesa.
    const times = jwtTimes(token);
    if (!times || entry?.match !== match || entry.user !== user || entry.login !== times.login) return null;
    const until = Date.parse(entry.until);
    if (Date.now() < until && until <= times.expires) return entry.until;
  } catch {
    // Referência ausente ou ilegível não dispensa a preparação.
  }
  return null;
}
