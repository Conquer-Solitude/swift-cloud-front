/**
 * 分享协作接口：收到/发出的分享列表、创建分享、撤销、链接解析、转存及分享下载地址。
 */
import { api } from "./client";
import type { ShareCreatePayload } from "../types";

export function listShares(scope: "received" | "sent", page: number, pageSize: number) {
  return api(`/shares?scope=${scope}&page=${page}&pageSize=${pageSize}`);
}

export function findRecipient(recipientBy: "username" | "email", recipient: string): Promise<{ recipientName: string }> {
  return api("/shares/recipient", "POST", { recipientBy, recipient });
}

export function createShare(payload: ShareCreatePayload) {
  return api("/shares", "POST", payload);
}

export function revokeShare(id: string) {
  return api(`/shares/${encodeURIComponent(id)}`, "DELETE");
}

export function resolveShareLink(token: string, code: string) {
  return api("/shares/resolve", "POST", { token, code });
}

export function saveShareToDrive(shareId: string, parentId: string, name: string) {
  return api(`/shares/${encodeURIComponent(shareId)}/save`, "POST", { parentId, name });
}

export function shareContentUrl(id: string) {
  return `/api/v1/shares/${encodeURIComponent(id)}/content`;
}
