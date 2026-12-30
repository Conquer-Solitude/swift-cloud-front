/**
 * 文件与回收站接口：目录/搜索列表、新建文件夹、重命名、移动、复制、删除、恢复、彻底删除及下载地址拼接。
 */
import { api } from "./client";
import type { FileItem, InstantUploadResult } from "../types";

export interface FileListQuery {
  page?: number;
  pageSize?: number;
  parentId?: string;
  q?: string;
}

/** 列出文件（按目录或搜索关键字），顺序与原实现保持一致：page, pageSize, 然后 parentId 或 q */
export function listFiles({ page = 1, pageSize = 100, parentId, q }: FileListQuery = {}) {
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (q) {
    qs.set("q", q);
  } else {
    qs.set("parentId", parentId ?? "root");
  }
  return api(`/files?${qs.toString()}`);
}

export function listTrash(page = 1, pageSize = 100) {
  return api(`/trash?page=${page}&pageSize=${pageSize}`);
}

export function createFolder(parentId: string, name: string) {
  return api("/folders", "POST", { parentId, name });
}

export function renameFile(id: string, name: string) {
  return api(`/files/${encodeURIComponent(id)}`, "PATCH", { name });
}

export function moveFile(id: string, parentId: string) {
  return api(`/files/${encodeURIComponent(id)}`, "PATCH", { parentId });
}

export function copyFile(id: string, parentId: string, name: string) {
  return api(`/files/${encodeURIComponent(id)}/copy`, "POST", { parentId, name });
}

export function deleteFile(id: string) {
  return api(`/files/${encodeURIComponent(id)}`, "DELETE");
}

export function restoreTrashItem(id: string, body: { name?: string }) {
  return api(`/trash/${encodeURIComponent(id)}/restore`, "POST", body);
}

export function purgeTrashItem(id: string) {
  return api(`/trash/${encodeURIComponent(id)}`, "DELETE");
}

/** 秒传查重：命中当前用户有权读取的同摘要同大小对象时直接创建文件记录，否则返回 { instant: false } */
export function instantUpload(payload: {
  sha256: string;
  size: number;
  name: string;
  parentId: string;
}): Promise<InstantUploadResult> {
  return api("/files/instant", "POST", payload);
}

/** 目标目录选择器：列出某目录下的直接子项 */
export function listChildItems(parentId: string): Promise<FileItem[] | { items?: FileItem[] }> {
  return api(`/files?parentId=${encodeURIComponent(parentId)}&page=1&pageSize=100`);
}

export function fileContentUrl(id: string) {
  return `/api/v1/files/${encodeURIComponent(id)}/content`;
}

/** 文件和分享共用 Netty 附件协议。代理回退页、错误 JSON 和不完整的分片都不能交给保存或预览。 */
export async function fetchContent(
  url: string,
  size?: number,
  signal?: AbortSignal,
  range?: { start: number; end: number }
) {
  const res = await fetch(url, {
    credentials: "same-origin",
    redirect: "error",
    signal,
    headers: range ? { Range: `bytes=${range.start}-${range.end}` } : undefined,
  });
  const type = res.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  const disposition = res.headers.get("Content-Disposition") || "";
  if (!res.ok) {
    const detail = type === "application/json" ? await res.json().catch(() => null) : null;
    throw new Error(detail?.message || `无法获取文件 (${res.status})`);
  }
  const expectedRange = range ? `bytes ${range.start}-${range.end}/${size}` : null;
  const length = range ? range.end - range.start + 1 : size;
  const declared = res.headers.get("Content-Length");
  if (res.status !== (range ? 206 : 200) || res.headers.get("Content-Range") !== expectedRange ||
      type !== "application/octet-stream" || !/^attachment(?:;|$)/i.test(disposition) ||
      (length !== undefined && declared !== null && Number(declared) !== length)) {
    await res.body?.cancel();
    throw new Error("文件响应异常，请刷新后重试");
  }
  const blob = await res.blob();
  const expectedSize = length ?? (declared === null ? undefined : Number(declared));
  if (expectedSize !== undefined && blob.size !== expectedSize) throw new Error("文件内容不完整，请重试");
  const filename = /;\s*filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  return { blob, name: filename ? decodeURIComponent(filename) : undefined };
}

export function previewUrl(id: string) {
  return `/api/v1/files/${encodeURIComponent(id)}/preview`;
}

/** PDF.js 使用半开区间。只接受精确的同源单段响应，不让代理回退页进入解析器。 */
export async function previewBytes(file: FileItem, start: number, end: number, mime: string, signal: AbortSignal) {
  const response = await fetch(previewUrl(file.id), {
    signal, redirect: "error", credentials: "same-origin",
    headers: end ? { Range: `bytes=${start}-${end - 1}` } : undefined,
  });
  const headers = response.headers;
  const type = headers.get("Content-Type")?.split(";")[0];
  if (!response.ok) {
    const data = type === "application/json" ? await response.json().catch(() => null) : null;
    throw new Error(data?.message || `预览请求失败 (${response.status})`);
  }
  const expected = end ? `bytes ${start}-${end - 1}/${file.size}` : null;
  if (response.status !== (end ? 206 : 200) || headers.get("Content-Range") !== expected ||
      headers.get("Content-Disposition") !== "inline" || type !== mime ||
      headers.get("Content-Length") !== String(end - start)) {
    await response.body?.cancel();
    throw new Error("预览响应异常，请刷新后重试");
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length !== end - start) throw new Error("预览内容不完整");
  return bytes;
}
