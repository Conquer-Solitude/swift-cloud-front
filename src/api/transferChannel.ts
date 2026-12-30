/**
 * WebSocket 控制通道随页面协议选择 WS 或 WSS，按 requestId 匹配 *_ACK 回执，支持 120 秒超时与断线时失败全部挂起请求。
 */
import type { UploadTask } from "../types";

export interface TransferChannel {
  /** 通过 WSS 控制通道发送命令，等待对应的 `${type}_ACK` */
  command(type: string, taskId?: string, data?: object): Promise<UploadTask>;
  /** 关闭连接并让所有挂起请求失败 */
  close(): void;
}

/**
 * 传输任务控制通道（WSS /ws/nftp）。
 * 首次指令建立连接，按 requestId 匹配回执，120 秒后超时。
 */
export function createTransferChannel(): TransferChannel {
  let socket: WebSocket | undefined;
  const pending = new Map<string, (msg?: any) => void>();

  function command(type: string, taskId = "", data: object = {}): Promise<UploadTask> {
    return new Promise((resolve, reject) => {
      if (!socket) {
        const scheme = location.protocol === "https:" ? "wss" : "ws";
        const s = (socket = new WebSocket(`${scheme}://${location.host}/ws/nftp`));
        s.onmessage = (e) => {
          try {
            const msg = JSON.parse(e.data);
            pending.get(msg.requestId)?.(msg);
          } catch {}
        };
        s.onclose = () => {
          socket = undefined;
          pending.forEach((done) => done());
        };
      }
      const ws = socket;
      const requestId = crypto.randomUUID();
      const timer = window.setTimeout(() => done(), 120000);
      function done(msg?: any) {
        clearTimeout(timer);
        pending.delete(requestId);
        if (
          msg?.type === `${type}_ACK` &&
          msg.data?.id &&
          (!taskId || msg.data.id === taskId)
        )
          resolve(msg.data);
        else reject(new Error(msg?.data?.message || "控制连接中断或请求超时"));
      }
      pending.set(requestId, done);
      const send = () => {
        if (!pending.has(requestId)) return;
        try {
          ws.send(JSON.stringify({ v: 1, type, requestId, taskId, data }));
        } catch {
          done();
        }
      };
      if (ws.readyState === WebSocket.OPEN) send();
      else if (ws.readyState === WebSocket.CONNECTING)
        ws.addEventListener("open", send, { once: true });
      else done();
    });
  }

  function close() {
    pending.forEach((done) => done());
    socket?.close();
  }

  return { command, close };
}
