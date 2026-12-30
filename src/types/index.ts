/**
 * 前端公共 TypeScript 类型定义：账号、文件、上传任务、分享、管理后台实体等，供 api、composables 与视图共同使用。
 */
// ---------- 账号 / 文件 ----------

export interface UserProfile {
  id: string;
  username: string;
  role: "USER" | "ADMIN";
  quotaBytes: number;
  usedBytes: number;
  reservedBytes: number;
  csrfToken?: string;
  email?: string;
}

export type NavKey = "files" | "transfer" | "sharing" | "trash" | "admin";

export interface Breadcrumb {
  id: string;
  name: string;
}

export interface FileItem {
  id: string;
  parentId: string;
  name: string;
  kind: "FILE" | "FOLDER";
  size: number;
  updatedAt: string;
  deletedAt?: string;
  /** 文件审核状态：PENDING 待审（默认可用）、APPROVED 已通过、BLOCKED 已拦截 */
  reviewStatus?: ReviewStatus;
}

export type ReviewStatus = "PENDING" | "APPROVED" | "BLOCKED";

/** 管理端文件审核列表条目 */
export interface AdminFileItem {
  id: string;
  name: string;
  size: number;
  ownerId: string;
  username?: string;
  updatedAt?: string;
  status?: ReviewStatus;
}

/** 秒传接口返回：instant=true 时 file 为直接创建好的文件记录 */
export interface InstantUploadResult {
  instant: boolean;
  file?: FileItem;
}

// ---------- 传输 ----------

export interface TransferChunk {
  index: number;
  sha256: string;
}

/** 传输中心（上传队列）中的任务 */
export interface UploadTask {
  id: string;
  name: string;
  state: string;
  size: number;
  chunkSize: number;
  confirmedBytes: number;
  totalChunks: number;
  completedChunks: TransferChunk[];
}

export interface UploadJob {
  task: UploadTask;
  ctrl: AbortController;
  stage: string;
}

/** 管理端看到的传输任务（字段更全，且部分可选） */
export interface AdminTransferTask {
  id: string;
  name: string;
  state: string;
  size: number;
  chunkSize?: number;
  confirmedBytes: number;
  totalChunks?: number;
  completedChunks?: TransferChunk[];
  userId?: string;
  username?: string;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: string;
}

// ---------- 分享 ----------

export interface ShareItem {
  id?: string;
  shareId?: string;
  fileId?: string;
  name?: string;
  fileName?: string;
  mode?: "LINK" | "MEMBER";
  size?: number;
  expiresAt?: string;
  ownerName?: string;
  recipientName?: string;
  token?: string;
  code?: string;
  url?: string;
  link?: string;
  [key: string]: any;
}

export interface ShareCreatePayload {
  fileId: string;
  mode: "LINK" | "MEMBER";
  expiresAt: string;
  recipient?: string;
  recipientBy?: "username" | "email";
  recipientName?: string;
}

// ---------- 管理端 ----------

export interface CurrentUser {
  id: string;
  username: string;
  role: "USER" | "ADMIN";
  quotaBytes?: number;
  usedBytes?: number;
  reservedBytes?: number;
}

export interface AdminUser {
  id: string;
  username: string;
  role: "USER" | "ADMIN";
  enabled: boolean;
  quotaBytes: number;
  usedBytes: number;
  reservedBytes: number;
  createdAt?: string;
  updatedAt?: string;
}

export type LogLevel = "INFO" | "SUCCESS" | "WARN" | "ERROR";

export interface AuditLog {
  id: string;
  time: string;
  level: LogLevel;
  action: string;
  target: string;
  detail: string;
  operator: string;
}

export type QuotaUnit = "B" | "MB" | "GB";

// ---------- 管理端统计 / 服务端审计日志 ----------

/** GET /api/v1/admin/stats 返回的全局统计字段 */
export interface AdminStats {
  userCount: number;
  enabledUserCount: number;
  fileCount: number;
  folderCount: number;
  trashCount: number;
  objectCount: number;
  shareCount: number;
  taskCount: number;
  activeTaskCount: number;
  totalQuotaBytes: number;
  totalUsedBytes: number;
  totalReservedBytes: number;
}

/** GET /api/v1/admin/logs 返回的服务端审计日志条目 */
export interface ServerAuditLog {
  id: string;
  createdAt: string;
  action: string;
  targetId?: string;
  detail?: string;
  actorId?: string;
}
