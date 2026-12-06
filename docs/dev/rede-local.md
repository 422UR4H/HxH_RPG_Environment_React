# Testar no tablet/celular pela rede local

Abra `http://<IP do PC>:5173` no aparelho (mesma rede).

- **Front:** nada a configurar. Sem `VITE_API_URL`/`VITE_WS_URL` no `.env` local, a página usa o próprio host
  (`src/services/serverUrls.ts`: API em `:5000`, WS em `:8081`). O Vite já escuta na rede (`server.host: true`).
- **Back (`.env` local):** `SERVER_ADDR=0.0.0.0:5000` e `http://<IP>:5173` em `ALLOWED_ORIGINS`. O game já
  escuta em todas as interfaces.
- **R2:** o CORS do bucket já libera o IP da rede do dono (`http://192.168.3.38:5173`). Se o IP do PC mudar,
  atualize `ALLOWED_ORIGINS` e o CORS do R2 (este último o dono faz no painel da Cloudflare).
- **Console do Android:** `chrome://inspect` no Chrome do PC.
- **Sentir desempenho:** build de produção, `npx vite build` e depois
  `npx vite preview --host --port 5173 --strictPort`.
