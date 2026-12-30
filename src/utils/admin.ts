/**
 * 管理后台专用工具：审计日志本地存储键、配额单位换算、配额预设、状态归一化与标签映射、管理端字节/时间格式化及进度计算。
 */
import type { AdminTransferTask, AdminUser, LogLevel, QuotaUnit } from "../types";

export const LOG_STORAGE_KEY = "swiftcloud_admin_audit_logs";

export const UNIT_FACTOR: Record<QuotaUnit, number> = {
  B: 1,
  MB: 1024 * 1024,
  GB: 1024 * 1024 * 1024
};

export const QUOTA_PRESETS = [
  { label: "100 MB", bytes: 100 * 1024 * 1024 },
  { label: "500 MB", bytes: 500 * 1024 * 1024 },
  { label: "1 GB", bytes: 1024 * 1024 * 1024 },
  { label: "5 GB", bytes: 5 * 1024 * 1024 * 1024 },
  { label: "10 GB", bytes: 10 * 1024 * 1024 * 1024 },
  { label: "50 GB", bytes: 50 * 1024 * 1024 * 1024 }
];

export function extractError(err: any): string {
  if (!err) return "未知错误";
  if (typeof err === "string") return err;
  const code = err.code ? `[${err.code}] ` : "";
  const msg = err.message || err.error || "请求失败";
  const reqId = err.requestId ? ` (requestId: ${err.requestId})` : "";
  return `${code}${msg}${reqId}`;
}

export function normalizeState(state?: string): string {
  const s = (state || "").toUpperCase();
  return s === "CANCELLED" ? "CANCELED" : s;
}

export function canCleanTransfer(state?: string): boolean {
  const s = normalizeState(state);
  return s === "CANCELED" || s === "EXPIRED" || s === "FAILED";
}

export function transferStateLabel(state?: string): string {
  const map: Record<string, string> = {
    UPLOADING: "上传中",
    PAUSED: "已暂停",
    COMPLETED: "已完成",
    CANCELED: "已取消",
    EXPIRED: "已过期",
    FAILED: "已失败"
  };
  const s = normalizeState(state);
  return map[s] || s || "未知";
}

export function transferStateTag(state?: string): "success" | "warning" | "danger" | "info" | "primary" {
  const s = normalizeState(state);
  if (s === "COMPLETED") return "success";
  if (s === "UPLOADING") return "primary";
  if (s === "PAUSED") return "warning";
  if (s === "CANCELED" || s === "EXPIRED" || s === "FAILED") return "danger";
  return "info";
}

export function logLevelTag(level: LogLevel): "success" | "warning" | "danger" | "info" {
  if (level === "SUCCESS") return "success";
  if (level === "WARN") return "warning";
  if (level === "ERROR") return "danger";
  return "info";
}

/** 管理后台使用的字节格式化（2 位小数） */
export function formatAdminBytes(bytes?: number): string {
  const n = Number(bytes || 0);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(2)} ${units[idx]}`;
}

/** 管理后台使用的时间格式化（精确到秒） */
export function formatAdminTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function calcUsagePercent(u: AdminUser): number {
  if (!u.quotaBytes || u.quotaBytes <= 0) return u.usedBytes + u.reservedBytes > 0 ? 100 : 0;
  const pct = ((u.usedBytes + u.reservedBytes) / u.quotaBytes) * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

export function calcTransferPercent(t: AdminTransferTask): number {
  if (normalizeState(t.state) === "COMPLETED") return 100;
  if (!t.size || t.size <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((t.confirmedBytes || 0) / t.size) * 100)));
}
