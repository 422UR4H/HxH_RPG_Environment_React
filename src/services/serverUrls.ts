// Em produção o Vercel define VITE_API_URL e VITE_WS_URL. Sem elas (dev), a página aberta pelo IP da
// rede local fala com o back no mesmo IP, e `localhost` continua `localhost`.

export function resolveApiUrl(envValue: string | undefined, hostname: string): string {
  return envValue ? envValue : `http://${hostname}:5000`;
}

export function resolveWsUrl(envValue: string | undefined, hostname: string): string {
  return envValue ? envValue : `ws://${hostname}:8081`;
}

// Lidos na hora da chamada (os testes trocam a env depois do import).
export function apiUrl(): string {
  return resolveApiUrl(import.meta.env.VITE_API_URL, window.location.hostname);
}

export function wsUrl(): string {
  return resolveWsUrl(import.meta.env.VITE_WS_URL, window.location.hostname);
}
