/**
 * Express HTTP 应用工厂。
 *
 * 结构：
 * - /health 用于部署探活；
 * - /ai/relay 校验目标后转发 OpenAI 兼容请求；
 * - CORS 与 JSON 中间件只在这里配置。
 *
 * Socket.IO 不属于本层，由启动入口把同一个 HTTP Server 交给实时通信层。
 */
import cors from 'cors';
import express from 'express';
import type { AiRelayPayload } from '../domain/types';

function isAllowedRelayTarget(target: URL): boolean {
  const host = target.hostname;
  const localHost = host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '0.0.0.0';
  if (target.protocol !== 'https:' && !localHost) {
    return false;
  }
  const privateAddress = /^(10|127)\.|^0\.0\.0\.0$|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\.|^\[::1\]$/.test(host);
  return !privateAddress || localHost;
}

export function createHttpApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get('/health', (_request, response) => response.json({ ok: true }));

  app.post('/ai/relay', async (request, response) => {
    const { url, key, body } = (request.body ?? {}) as AiRelayPayload;
    if (typeof url !== 'string' || typeof key !== 'string' || !key.trim() || typeof body !== 'object' || !body) {
      response.status(400).json({ error: { message: '缺少 url / key / body' } });
      return;
    }

    let target: URL;
    try {
      target = new URL(url);
    } catch {
      response.status(400).json({ error: { message: 'url 无效' } });
      return;
    }
    if (!isAllowedRelayTarget(target)) {
      response.status(400).json({ error: { message: '为保护密钥，中转仅支持 HTTPS 公网地址或本机调试地址' } });
      return;
    }

    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
      response.status(upstream.status).type('application/json').send(await upstream.text());
    } catch (error) {
      const timedOut = String(error).toLowerCase().includes('timeout');
      response.status(502).json({
        error: { message: timedOut ? '上游 API 超时（120s），请稍后重试或换更快的模型' : '上游 API 请求失败' },
      });
    }
  });
  return app;
}
