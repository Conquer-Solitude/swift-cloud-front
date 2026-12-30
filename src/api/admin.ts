/**
 * 管理后台接口：用户列表与启停/配额更新、传输任务列表与清理。
 */
import { api } from "./client";

export function listAdminUsers(page: number, pageSize: number) {
  return api(`/admin/users?page=${page}&pageSize=${pageSize}`);
}

export function updateAdminUser(id: string, payload: { enabled?: boolean; quotaBytes?: number }) {
  return api(`/admin/users/${encodeURIComponent(id)}`, "PATCH", payload);
}

export function listAdminTransfers(page: number, pageSize: number) {
  return api(`/admin/transfers?page=${page}&pageSize=${pageSize}`);
}

export function deleteAdminTransfer(id: string) {
  return api(`/admin/transfers/${encodeURIComponent(id)}`, "DELETE");
}

/** 管理端文件审核：分页列出文件，可按关键字与审核状态过滤 */
export function listAdminFiles(page: number, pageSize: number, keyword = "", status = "") {
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  qs.set("keyword", keyword);
  qs.set("status", status);
  return api(`/admin/files?${qs.toString()}`);
}

/** 审核单个文件：status 取 PENDING / APPROVED / BLOCKED，返回更新后的文件条目 */
export function reviewAdminFile(id: string, status: "PENDING" | "APPROVED" | "BLOCKED") {
  return api(`/admin/files/${encodeURIComponent(id)}`, "PATCH", { status });
}

/** 获取全局存储/用户/任务统计（服务端汇总，不依赖分页） */
export function getAdminStats() {
  return api("/admin/stats");
}

/** 分页查询服务端审计日志，可按 action 精确过滤 */
export function listAdminLogs(page: number, pageSize: number, action = "") {
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (action) qs.set("action", action);
  return api(`/admin/logs?${qs.toString()}`);
}
