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
    // Um trecho da assinatura identifica o JWT sem duplicar a credencial.
    sessionStorage.setItem(key, JSON.stringify({ match, user, signature: token.split(".")[2]?.slice(0, 16), until }));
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
    if (entry?.match === match && entry.user === user && entry.signature &&
        entry.signature === token.split(".")[2]?.slice(0, 16) && Date.parse(entry.until) > Date.now()) {
      return entry.until;
    }
  } catch {
    // Referência ausente ou ilegível não dispensa a preparação.
  }
  return null;
}
