/**
 * 分享模块专用工具：分享 ID 提取、分享时间（本地化格式）、分享大小格式化。
 */
import type { ShareItem } from "../types";

export function getShareId(item: ShareItem | null | undefined): string {
  return String(item?.shareId || item?.id || "");
}

export function formatShareTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function formatShareSize(bytes?: number): string {
  if (typeof bytes !== "number" || Number.isNaN(bytes)) return "-";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`;
}

export interface LinkInfo {
  url: string;
  code: string;
  expiresAt: string;
}

// 只从输入取出令牌。粘贴的站点、查询参数、提取码都不能影响请求目标。
export function parseShareToken(input: string): string {
  const value = input.trim();
  const valid = (s: string) => /^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/.test(s) && s.length <= 160;
  if (valid(value)) return value;
  if (!/^(https?:\/\/|\/?#|\/\?)/i.test(value)) return "";
  try {
    const url = new URL(value, location.origin);
    const token = new URLSearchParams(url.hash.slice(1)).get("token") || url.searchParams.get("token") || "";
    return valid(token) ? token : "";
  } catch { return ""; }
}

export function localLink(url: URL | string) {
  return /^(localhost|127(?:\.\d+){3}|\[::1\])$/i.test(new URL(url).hostname);
}

export function shareSite(configured = import.meta.env.VITE_PUBLIC_SITE_URL): URL {
  const url = new URL(configured?.trim() || location.origin);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      !(url.protocol === "https:" || (url.protocol === "http:" && localLink(url)))) {
    throw new Error("请配置可信的前端站点根地址 VITE_PUBLIC_SITE_URL");
  }
  return url;
}

export function shareUrl(token: string, configured?: string) {
  const url = shareSite(configured);
  url.hash = new URLSearchParams({ token }).toString();
  return url.href;
}

