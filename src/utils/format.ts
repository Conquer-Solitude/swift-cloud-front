/**
 * 文件列表与侧边栏通用格式化工具：字节大小（1 位小数）、时间（精确到分钟）、文件夹优先排序。
 */
import type { FileItem } from "../types";

/** 文件列表 / 侧边栏配额使用的字节格式化（1 位小数） */
export function formatBytes(n?: number): string {
  if (!n || n <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 || i === 0 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`;
}

/** 文件列表 / 回收站使用的时间格式化（精确到分钟） */
export function formatTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 文件夹优先，其余按更新时间倒序 */
export function sortItems(list: FileItem[]): FileItem[] {
  return [...list].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "FOLDER" ? -1 : 1;
    return (b.updatedAt || "").localeCompare(a.updatedAt || "");
  });
}
