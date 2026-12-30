/**
 * 传输中心接口：任务列表、任务详情，以及单 PUT 流式上传（/transfers/{id}/stream）的请求封装。
 */
import { api, csrf } from "./client";

export function listTransfers(page: number, pageSize: number) {
  return api(`/transfers?page=${page}&pageSize=${pageSize}`);
}

export function getTransfer(id: string) {
  return api(`/transfers/${encodeURIComponent(id)}`);
}

/**
 * 单 PUT 流式上传：从 offset 开始把剩余内容一次性流式推给后端。
 * 保留原有请求头与错误解析行为。
 */
export async function streamUpload(
  id: string,
  offset: number,
  body: Blob,
  signal: AbortSignal
) {
  const res = await fetch(`/api/v1/transfers/${encodeURIComponent(id)}/stream`, {
    method: "PUT",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/octet-stream",
      "X-CSRF-Token": csrf.value,
      "X-Upload-Offset": String(offset)
    },
    body,
    signal
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `流式上传失败 (${res.status})`);
  }
  return res.json();
}
