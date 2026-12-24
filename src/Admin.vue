<template>
  <div class="admin-panel">
    <div class="admin-header">
      <div>
        <h2 class="admin-title">SwiftCloud 系统管理面板</h2>
        <span class="admin-sub" v-if="me">当前管理员：{{ me.username }} ({{ me.role }})</span>
      </div>
      <el-button type="primary" :loading="refreshingAll" @click="refreshAll">刷新数据</el-button>
    </div>

    <el-row :gutter="16" class="stats-row">
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">账号总览</div>
          <div class="stat-value">{{ userTotal }}</div>
          <div class="stat-foot">
            本页启用 {{ enabledUserCount }} / 禁用 {{ disabledUserCount }}
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">本页存储占用</div>
          <div class="stat-value">{{ formatBytes(totalUsedBytes) }}</div>
          <div class="stat-foot">
            预留 {{ formatBytes(totalReservedBytes) }} / 配额 {{ formatBytes(totalQuotaBytes) }}
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">传输任务</div>
          <div class="stat-value">{{ transferTotal }}</div>
          <div class="stat-foot">
            本页活跃 {{ activeTransferCount }} / 可清理 {{ cleanableTransfers.length }}
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">审计操作日志</div>
          <div class="stat-value">{{ logs.length }}</div>
          <div class="stat-foot">异常记录 {{ errorLogCount }} 条</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="main-card">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="用户与配额" name="users">
          <div class="toolbar">
            <el-input
              v-model="userFilter.keyword"
              placeholder="筛选用户名或 ID"
              clearable
              style="width: 220px"
            />
            <el-select v-model="userFilter.role" style="width: 130px">
              <el-option label="全部角色" value="ALL" />
              <el-option label="管理员" value="ADMIN" />
              <el-option label="普通用户" value="USER" />
            </el-select>
            <el-select v-model="userFilter.status" style="width: 130px">
              <el-option label="全部状态" value="ALL" />
              <el-option label="已启用" value="ENABLED" />
              <el-option label="已停用" value="DISABLED" />
            </el-select>
            <el-button :loading="usersLoading" @click="loadUsers">刷新用户</el-button>
          </div>

          <el-table :data="filteredUsers" v-loading="usersLoading" border stripe style="width: 100%">
            <el-table-column label="用户" min-width="180">
              <template #default="{ row }">
                <div class="cell-primary">{{ row.username }}</div>
                <div class="cell-sub">ID: {{ row.id }}</div>
              </template>
            </el-table-column>

            <el-table-column label="角色" width="110" align="center">
              <template #default="{ row }">
                <el-tag :type="row.role === 'ADMIN' ? 'danger' : 'info'" size="small">
                  {{ row.role === 'ADMIN' ? 'ADMIN' : 'USER' }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column label="账号启停" width="130" align="center">
              <template #default="{ row }">
                <el-switch
                  :model-value="row.enabled"
                  :loading="Boolean(userBusy[row.id])"
                  :disabled="Boolean(me && me.id === row.id)"
                  inline-prompt
                  active-text="启用"
                  inactive-text="停用"
                  @change="(val: string | number | boolean) => toggleUserEnabled(row, Boolean(val))"
                />
              </template>
            </el-table-column>

            <el-table-column label="存储配额使用" min-width="260">
              <template #default="{ row }">
                <el-progress
                  :percentage="calcUsagePercent(row)"
                  :status="calcUsagePercent(row) >= 95 ? 'exception' : calcUsagePercent(row) >= 80 ? 'warning' : undefined"
                  :stroke-width="10"
                />
                <div class="cell-sub">
                  已用 {{ formatBytes(row.usedBytes) }} · 预留 {{ formatBytes(row.reservedBytes) }} / 配额 {{ formatBytes(row.quotaBytes) }}
                </div>
              </template>
            </el-table-column>

            <el-table-column label="操作" width="130" fixed="right" align="center">
              <template #default="{ row }">
                <el-button size="small" type="primary" link @click="openQuotaDialog(row)">
                  调整配额
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="userPage"
              v-model:page-size="userPageSize"
              :page-sizes="[10, 20, 50, 100]"
              :total="userTotal"
              layout="total, sizes, prev, pager, next"
              @current-change="loadUsers"
              @size-change="handleUserSizeChange"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="传输任务" name="transfers">
          <div class="toolbar">
            <el-input
              v-model="transferFilter.keyword"
              placeholder="筛选文件名、任务 ID 或用户"
              clearable
              style="width: 240px"
            />
            <el-select v-model="transferFilter.state" style="width: 150px">
              <el-option label="全部状态" value="ALL" />
              <el-option label="上传中" value="UPLOADING" />
              <el-option label="已暂停" value="PAUSED" />
              <el-option label="已完成" value="COMPLETED" />
              <el-option label="已取消" value="CANCELED" />
              <el-option label="已过期" value="EXPIRED" />
            </el-select>
            <el-button :loading="transfersLoading" @click="loadTransfers">刷新任务</el-button>
            <el-button
              type="danger"
              plain
              :disabled="cleanableTransfers.length === 0 || batchCleaning"
              :loading="batchCleaning"
              @click="cleanAllCleanable"
            >
              批量清理可清理任务 ({{ cleanableTransfers.length }})
            </el-button>
          </div>

          <el-table :data="filteredTransfers" v-loading="transfersLoading" border stripe style="width: 100%">
            <el-table-column label="任务 / 文件" min-width="220">
              <template #default="{ row }">
                <div class="cell-primary">{{ row.name || '(未命名)' }}</div>
                <div class="cell-sub">
                  ID: {{ row.id }}
                  <span v-if="row.username || row.userId"> · 用户: {{ row.username || row.userId }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="状态" width="120" align="center">
              <template #default="{ row }">
                <el-tag :type="transferStateTag(row.state)" size="small">
                  {{ transferStateLabel(row.state) }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column label="传输进度" min-width="230">
              <template #default="{ row }">
                <el-progress
                  :percentage="calcTransferPercent(row)"
                  :status="row.state === 'COMPLETED' ? 'success' : canCleanTransfer(row.state) ? 'exception' : undefined"
                  :stroke-width="10"
                />
                <div class="cell-sub">
                  {{ formatBytes(row.confirmedBytes) }} / {{ formatBytes(row.size) }}
                  <span v-if="row.totalChunks">
                    · 分片 {{ row.completedChunks ? row.completedChunks.length : 0 }}/{{ row.totalChunks }}
                  </span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="更新时间" width="180">
              <template #default="{ row }">
                {{ formatTime(row.updatedAt || row.createdAt) }}
              </template>
            </el-table-column>

            <el-table-column label="操作" width="160" fixed="right" align="center">
              <template #default="{ row }">
                <el-button size="small" link type="primary" @click="openTransferDetail(row)">
                  详情
                </el-button>
                <el-popconfirm
                  v-if="canCleanTransfer(row.state)"
                  title="确认清理该已取消/已过期任务？"
                  confirm-button-text="清理"
                  cancel-button-text="取消"
                  @confirm="cleanTransfer(row)"
                >
                  <template #reference>
                    <el-button
                      size="small"
                      link
                      type="danger"
                      :loading="Boolean(transferBusy[row.id])"
                    >
                      清理
                    </el-button>
                  </template>
                </el-popconfirm>
                <el-tooltip v-else content="仅允许清理已取消或已过期任务，禁止删除活跃任务" placement="top">
                  <span>
                    <el-button size="small" link disabled>清理</el-button>
                  </span>
                </el-tooltip>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="transferPage"
              v-model:page-size="transferPageSize"
              :page-sizes="[10, 20, 50, 100]"
              :total="transferTotal"
              layout="total, sizes, prev, pager, next"
              @current-change="loadTransfers"
              @size-change="handleTransferSizeChange"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="操作日志" name="logs">
          <div class="toolbar">
            <el-input
              v-model="logFilter.keyword"
              placeholder="筛选操作、目标或详情"
              clearable
              style="width: 240px"
            />
            <el-select v-model="logFilter.level" style="width: 130px">
              <el-option label="全部级别" value="ALL" />
              <el-option label="成功" value="SUCCESS" />
              <el-option label="信息" value="INFO" />
              <el-option label="警告" value="WARN" />
              <el-option label="错误" value="ERROR" />
            </el-select>
            <el-button @click="exportLogs" :disabled="logs.length === 0">导出 JSON</el-button>
            <el-popconfirm title="确认清空本地操作日志？" @confirm="clearLogs">
              <template #reference>
                <el-button type="danger" plain :disabled="logs.length === 0">清空日志</el-button>
              </template>
            </el-popconfirm>
          </div>

          <el-table :data="filteredLogs" border stripe style="width: 100%" max-height="480">
            <el-table-column label="时间" width="180">
              <template #default="{ row }">{{ formatTime(row.time) }}</template>
            </el-table-column>
            <el-table-column label="级别" width="95" align="center">
              <template #default="{ row }">
                <el-tag :type="logLevelTag(row.level)" size="small">{{ row.level }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="action" label="操作" width="140" />
            <el-table-column prop="target" label="目标" min-width="160" />
            <el-table-column prop="detail" label="详情" min-width="240" />
            <el-table-column prop="operator" label="操作人" width="120" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog v-model="quotaDialogVisible" title="调整用户存储配额" width="480px" destroy-on-close>
      <el-form v-if="quotaTarget" label-width="96px">
        <el-form-item label="目标账号">
          <span>{{ quotaTarget.username }} ({{ quotaTarget.id }})</span>
        </el-form-item>
        <el-form-item label="当前占用">
          <span>
            已用 {{ formatBytes(quotaTarget.usedBytes) }} + 预留 {{ formatBytes(quotaTarget.reservedBytes) }}
            / 原配额 {{ formatBytes(quotaTarget.quotaBytes) }}
          </span>
        </el-form-item>
        <el-form-item label="快捷配额">
          <div class="preset-group">
            <el-button
              v-for="preset in quotaPresets"
              :key="preset.label"
              size="small"
              @click="applyQuotaPreset(preset.bytes)"
            >
              {{ preset.label }}
            </el-button>
          </div>
        </el-form-item>
        <el-form-item label="新配额">
          <div class="quota-input-row">
            <el-input-number
              v-model="quotaInputValue"
              :min="0"
              :precision="quotaUnit === 'B' ? 0 : 2"
              :step="quotaUnit === 'B' ? 1024 : 1"
              style="flex: 1"
            />
            <el-select v-model="quotaUnit" style="width: 90px" @change="handleUnitChange">
              <el-option label="GB" value="GB" />
              <el-option label="MB" value="MB" />
              <el-option label="Bytes" value="B" />
            </el-select>
          </div>
          <div class="cell-sub" style="margin-top: 6px">
            折合精确字节数：{{ computedQuotaBytes.toLocaleString() }} B ({{ formatBytes(computedQuotaBytes) }})
          </div>
          <div
            v-if="computedQuotaBytes < (quotaTarget.usedBytes + quotaTarget.reservedBytes)"
            class="warn-text"
          >
            提示：新配额低于当前已用与预留空间之和，用户将无法继续上传。
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="quotaDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="quotaSaving" @click="saveQuota">保存配额</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailDialogVisible" title="传输任务快照" width="560px" destroy-on-close>
      <el-descriptions v-if="selectedTransfer" :column="2" border size="small">
        <el-descriptions-item label="任务 ID" :span="2">{{ selectedTransfer.id }}</el-descriptions-item>
        <el-descriptions-item label="文件名" :span="2">{{ selectedTransfer.name }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="transferStateTag(selectedTransfer.state)" size="small">
            {{ transferStateLabel(selectedTransfer.state) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="所属用户">
          {{ selectedTransfer.username || selectedTransfer.userId || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="文件大小">{{ formatBytes(selectedTransfer.size) }}</el-descriptions-item>
        <el-descriptions-item label="已确认字节">{{ formatBytes(selectedTransfer.confirmedBytes) }}</el-descriptions-item>
        <el-descriptions-item label="分片大小">{{ formatBytes(selectedTransfer.chunkSize || 0) }}</el-descriptions-item>
        <el-descriptions-item label="分片进度">
          {{ selectedTransfer.completedChunks ? selectedTransfer.completedChunks.length : 0 }} / {{ selectedTransfer.totalChunks || 0 }}
        </el-descriptions-item>
        <el-descriptions-item label="更新时间">{{ formatTime(selectedTransfer.updatedAt || selectedTransfer.createdAt) }}</el-descriptions-item>
        <el-descriptions-item label="过期时间">{{ formatTime(selectedTransfer.expiresAt) }}</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="detailDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "./api";

interface CurrentUser {
  id: string;
  username: string;
  role: "USER" | "ADMIN";
  quotaBytes?: number;
  usedBytes?: number;
  reservedBytes?: number;
}

interface AdminUser {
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

interface TransferChunk {
  index: number;
  sha256: string;
}

interface TransferTask {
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

type LogLevel = "INFO" | "SUCCESS" | "WARN" | "ERROR";

interface AuditLog {
  id: string;
  time: string;
  level: LogLevel;
  action: string;
  target: string;
  detail: string;
  operator: string;
}

const LOG_STORAGE_KEY = "swiftcloud_admin_audit_logs";
const UNIT_FACTOR: Record<"B" | "MB" | "GB", number> = {
  B: 1,
  MB: 1024 * 1024,
  GB: 1024 * 1024 * 1024
};

const activeTab = ref<"users" | "transfers" | "logs">("users");
const me = ref<CurrentUser | null>(null);
const refreshingAll = ref(false);

const users = ref<AdminUser[]>([]);
const userTotal = ref(0);
const userPage = ref(1);
const userPageSize = ref(20);
const usersLoading = ref(false);
const userBusy = reactive<Record<string, boolean>>({});
const userFilter = reactive({ keyword: "", role: "ALL", status: "ALL" });

const transfers = ref<TransferTask[]>([]);
const transferTotal = ref(0);
const transferPage = ref(1);
const transferPageSize = ref(20);
const transfersLoading = ref(false);
const batchCleaning = ref(false);
const transferBusy = reactive<Record<string, boolean>>({});
const transferFilter = reactive({ keyword: "", state: "ALL" });

const logs = ref<AuditLog[]>(loadStoredLogs());
const logFilter = reactive({ keyword: "", level: "ALL" });

const quotaDialogVisible = ref(false);
const quotaTarget = ref<AdminUser | null>(null);
const quotaUnit = ref<"B" | "MB" | "GB">("GB");
const lastQuotaUnit = ref<"B" | "MB" | "GB">("GB");
const quotaInputValue = ref(1);
const quotaSaving = ref(false);

const quotaPresets = [
  { label: "100 MB", bytes: 100 * 1024 * 1024 },
  { label: "500 MB", bytes: 500 * 1024 * 1024 },
  { label: "1 GB", bytes: 1024 * 1024 * 1024 },
  { label: "5 GB", bytes: 5 * 1024 * 1024 * 1024 },
  { label: "10 GB", bytes: 10 * 1024 * 1024 * 1024 },
  { label: "50 GB", bytes: 50 * 1024 * 1024 * 1024 }
];

const detailDialogVisible = ref(false);
const selectedTransfer = ref<TransferTask | null>(null);

const enabledUserCount = computed(() => users.value.filter((u) => u.enabled).length);
const disabledUserCount = computed(() => users.value.filter((u) => !u.enabled).length);
const totalUsedBytes = computed(() => users.value.reduce((s, u) => s + (u.usedBytes || 0), 0));
const totalReservedBytes = computed(() => users.value.reduce((s, u) => s + (u.reservedBytes || 0), 0));
const totalQuotaBytes = computed(() => users.value.reduce((s, u) => s + (u.quotaBytes || 0), 0));

const activeTransferCount = computed(() =>
  transfers.value.filter((t) => ["UPLOADING", "PAUSED", "INIT", "PENDING"].includes((t.state || "").toUpperCase())).length
);
const cleanableTransfers = computed(() => transfers.value.filter((t) => canCleanTransfer(t.state)));
const errorLogCount = computed(() => logs.value.filter((l) => l.level === "ERROR").length);

const filteredUsers = computed(() => {
  const kw = userFilter.keyword.trim().toLowerCase();
  return users.value.filter((u) => {
    if (userFilter.role !== "ALL" && u.role !== userFilter.role) return false;
    if (userFilter.status === "ENABLED" && !u.enabled) return false;
    if (userFilter.status === "DISABLED" && u.enabled) return false;
    if (kw && !u.username.toLowerCase().includes(kw) && !u.id.toLowerCase().includes(kw)) return false;
    return true;
  });
});

const filteredTransfers = computed(() => {
  const kw = transferFilter.keyword.trim().toLowerCase();
  return transfers.value.filter((t) => {
    const st = normalizeState(t.state);
    if (transferFilter.state !== "ALL" && st !== transferFilter.state) return false;
    if (kw) {
      const hay = `${t.name || ""} ${t.id || ""} ${t.username || ""} ${t.userId || ""}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
});

const filteredLogs = computed(() => {
  const kw = logFilter.keyword.trim().toLowerCase();
  return logs.value.filter((l) => {
    if (logFilter.level !== "ALL" && l.level !== logFilter.level) return false;
    if (kw) {
      const hay = `${l.action} ${l.target} ${l.detail} ${l.operator}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
});

const computedQuotaBytes = computed(() => {
  const val = Number(quotaInputValue.value);
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.round(val * UNIT_FACTOR[quotaUnit.value]);
});

function loadStoredLogs(): AuditLog[] {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 200) : [];
  } catch {
    return [];
  }
}

function saveStoredLogs() {
  try {
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs.value.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

function addLog(level: LogLevel, action: string, target: string, detail: string) {
  const entry: AuditLog = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    time: new Date().toISOString(),
    level,
    action,
    target,
    detail,
    operator: me.value?.username || "admin"
  };
  logs.value = [entry, ...logs.value].slice(0, 200);
  saveStoredLogs();
}

function extractError(err: any): string {
  if (!err) return "未知错误";
  if (typeof err === "string") return err;
  const code = err.code ? `[${err.code}] ` : "";
  const msg = err.message || err.error || "请求失败";
  const reqId = err.requestId ? ` (requestId: ${err.requestId})` : "";
  return `${code}${msg}${reqId}`;
}

function normalizeState(state?: string): string {
  const s = (state || "").toUpperCase();
  return s === "CANCELLED" ? "CANCELED" : s;
}

function canCleanTransfer(state?: string): boolean {
  const s = normalizeState(state);
  return s === "CANCELED" || s === "EXPIRED" || s === "FAILED";
}

function transferStateLabel(state?: string): string {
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

function transferStateTag(state?: string): "success" | "warning" | "danger" | "info" | "primary" {
  const s = normalizeState(state);
  if (s === "COMPLETED") return "success";
  if (s === "UPLOADING") return "primary";
  if (s === "PAUSED") return "warning";
  if (s === "CANCELED" || s === "EXPIRED" || s === "FAILED") return "danger";
  return "info";
}

function logLevelTag(level: LogLevel): "success" | "warning" | "danger" | "info" {
  if (level === "SUCCESS") return "success";
  if (level === "WARN") return "warning";
  if (level === "ERROR") return "danger";
  return "info";
}

function formatBytes(bytes?: number): string {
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

function formatTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function calcUsagePercent(u: AdminUser): number {
  if (!u.quotaBytes || u.quotaBytes <= 0) return u.usedBytes + u.reservedBytes > 0 ? 100 : 0;
  const pct = ((u.usedBytes + u.reservedBytes) / u.quotaBytes) * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

function calcTransferPercent(t: TransferTask): number {
  if (normalizeState(t.state) === "COMPLETED") return 100;
  if (!t.size || t.size <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((t.confirmedBytes || 0) / t.size) * 100)));
}

async function loadMe() {
  try {
    me.value = await api("/me");
  } catch (err) {
    addLog("WARN", "加载当前用户", "/me", extractError(err));
  }
}

async function loadUsers() {
  usersLoading.value = true;
  try {
    const res = await api(`/admin/users?page=${userPage.value}&pageSize=${userPageSize.value}`);
    const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
    users.value = list.map((u: any) => ({
      ...u,
      enabled: u.enabled !== false,
      quotaBytes: Number(u.quotaBytes || 0),
      usedBytes: Number(u.usedBytes || 0),
      reservedBytes: Number(u.reservedBytes || 0)
    }));
    userTotal.value = typeof res?.total === "number" ? res.total : users.value.length;
  } catch (err) {
    const msg = extractError(err);
    ElMessage.error(`加载用户列表失败：${msg}`);
    addLog("ERROR", "查询用户列表", `/admin/users`, msg);
  } finally {
    usersLoading.value = false;
  }
}

async function loadTransfers() {
  transfersLoading.value = true;
  try {
    const res = await api(`/admin/transfers?page=${transferPage.value}&pageSize=${transferPageSize.value}`);
    const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
    transfers.value = list.map((t: any) => ({
      ...t,
      size: Number(t.size || 0),
      confirmedBytes: Number(t.confirmedBytes || 0),
      chunkSize: t.chunkSize ? Number(t.chunkSize) : undefined,
      totalChunks: t.totalChunks ? Number(t.totalChunks) : undefined
    }));
    transferTotal.value = typeof res?.total === "number" ? res.total : transfers.value.length;
  } catch (err) {
    const msg = extractError(err);
    ElMessage.error(`加载传输任务失败：${msg}`);
    addLog("ERROR", "查询传输任务", `/admin/transfers`, msg);
  } finally {
    transfersLoading.value = false;
  }
}

async function refreshAll() {
  refreshingAll.value = true;
  try {
    await Promise.all([loadUsers(), loadTransfers()]);
    addLog("INFO", "刷新面板", "全部数据", `用户 ${userTotal.value}，任务 ${transferTotal.value}`);
  } finally {
    refreshingAll.value = false;
  }
}

function handleUserSizeChange() {
  userPage.value = 1;
  loadUsers();
}

function handleTransferSizeChange() {
  transferPage.value = 1;
  loadTransfers();
}

async function toggleUserEnabled(user: AdminUser, nextEnabled: boolean) {
  userBusy[user.id] = true;
  try {
    await api(`/admin/users/${encodeURIComponent(user.id)}`, "PATCH", { enabled: nextEnabled });
    user.enabled = nextEnabled;
    const actionText = nextEnabled ? "启用账号" : "停用账号";
    ElMessage.success(`已${actionText}：${user.username}`);
    addLog("SUCCESS", actionText, `${user.username} (${user.id})`, `enabled -> ${nextEnabled}`);
  } catch (err) {
    const msg = extractError(err);
    ElMessage.error(`更新账号状态失败：${msg}`);
    addLog("ERROR", "更新账号状态", `${user.username} (${user.id})`, msg);
  } finally {
    userBusy[user.id] = false;
  }
}

function openQuotaDialog(user: AdminUser) {
  quotaTarget.value = user;
  if (user.quotaBytes >= UNIT_FACTOR.GB && user.quotaBytes % UNIT_FACTOR.MB === 0) {
    quotaUnit.value = "GB";
    quotaInputValue.value = Number((user.quotaBytes / UNIT_FACTOR.GB).toFixed(2));
  } else if (user.quotaBytes >= UNIT_FACTOR.MB) {
    quotaUnit.value = "MB";
    quotaInputValue.value = Number((user.quotaBytes / UNIT_FACTOR.MB).toFixed(2));
  } else {
    quotaUnit.value = "B";
    quotaInputValue.value = user.quotaBytes;
  }
  lastQuotaUnit.value = quotaUnit.value;
  quotaDialogVisible.value = true;
}

function handleUnitChange(newUnit: "B" | "MB" | "GB") {
  const currentBytes = Math.round((Number(quotaInputValue.value) || 0) * UNIT_FACTOR[lastQuotaUnit.value]);
  quotaInputValue.value =
    newUnit === "B"
      ? currentBytes
      : Number((currentBytes / UNIT_FACTOR[newUnit]).toFixed(2));
  lastQuotaUnit.value = newUnit;
}

function applyQuotaPreset(bytes: number) {
  if (bytes >= UNIT_FACTOR.GB) {
    quotaUnit.value = "GB";
    lastQuotaUnit.value = "GB";
    quotaInputValue.value = Number((bytes / UNIT_FACTOR.GB).toFixed(2));
  } else {
    quotaUnit.value = "MB";
    lastQuotaUnit.value = "MB";
    quotaInputValue.value = Number((bytes / UNIT_FACTOR.MB).toFixed(2));
  }
}

async function saveQuota() {
  if (!quotaTarget.value) return;
  const target = quotaTarget.value;
  const nextQuota = computedQuotaBytes.value;
  if (!Number.isInteger(nextQuota) || nextQuota < 0) {
    ElMessage.warning("配额必须为非负整数");
    return;
  }
  quotaSaving.value = true;
  const oldQuota = target.quotaBytes;
  try {
    await api(`/admin/users/${encodeURIComponent(target.id)}`, "PATCH", { quotaBytes: nextQuota });
    target.quotaBytes = nextQuota;
    quotaDialogVisible.value = false;
    ElMessage.success(`已更新 ${target.username} 配额为 ${formatBytes(nextQuota)}`);
    addLog(
      "SUCCESS",
      "调整配额",
      `${target.username} (${target.id})`,
      `${formatBytes(oldQuota)} -> ${formatBytes(nextQuota)} (${nextQuota} B)`
    );
  } catch (err) {
    const msg = extractError(err);
    ElMessage.error(`调整配额失败：${msg}`);
    addLog("ERROR", "调整配额", `${target.username} (${target.id})`, msg);
  } finally {
    quotaSaving.value = false;
  }
}

function openTransferDetail(task: TransferTask) {
  selectedTransfer.value = task;
  detailDialogVisible.value = true;
}

async function cleanTransfer(task: TransferTask) {
  if (!canCleanTransfer(task.state)) {
    ElMessage.warning("禁止删除活跃任务");
    return;
  }
  transferBusy[task.id] = true;
  try {
    await api(`/admin/transfers/${encodeURIComponent(task.id)}`, "DELETE");
    transfers.value = transfers.value.filter((t) => t.id !== task.id);
    transferTotal.value = Math.max(0, transferTotal.value - 1);
    ElMessage.success(`已清理任务：${task.name || task.id}`);
    addLog("SUCCESS", "清理传输任务", `${task.name || task.id} (${task.id})`, `原状态 ${normalizeState(task.state)}`);
  } catch (err) {
    const msg = extractError(err);
    ElMessage.error(`清理任务失败：${msg}`);
    addLog("ERROR", "清理传输任务", `${task.name || task.id} (${task.id})`, msg);
  } finally {
    transferBusy[task.id] = false;
  }
}

async function cleanAllCleanable() {
  const targets = [...cleanableTransfers.value];
  if (targets.length === 0) return;
  try {
    await ElMessageBox.confirm(
      `确认清理本页全部 ${targets.length} 个已取消或已过期任务？`,
      "批量清理确认",
      { type: "warning", confirmButtonText: "确认清理", cancelButtonText: "取消" }
    );
  } catch {
    return;
  }

  batchCleaning.value = true;
  let okCount = 0;
  let failCount = 0;
  try {
    for (const task of targets) {
      try {
        await api(`/admin/transfers/${encodeURIComponent(task.id)}`, "DELETE");
        okCount += 1;
        addLog("SUCCESS", "批量清理任务", `${task.name || task.id} (${task.id})`, `原状态 ${normalizeState(task.state)}`);
      } catch (err) {
        failCount += 1;
        addLog("ERROR", "批量清理任务", `${task.name || task.id} (${task.id})`, extractError(err));
      }
    }
    await loadTransfers();
    if (failCount === 0) {
      ElMessage.success(`批量清理完成，共清理 ${okCount} 个任务`);
    } else {
      ElMessage.warning(`批量清理完成：成功 ${okCount} 个，失败 ${failCount} 个`);
    }
  } finally {
    batchCleaning.value = false;
  }
}

function exportLogs() {
  const blob = new Blob([JSON.stringify(logs.value, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `swiftcloud-admin-logs-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function clearLogs() {
  logs.value = [];
  saveStoredLogs();
  ElMessage.success("操作日志已清空");
}

onMounted(async () => {
  await loadMe();
  await Promise.all([loadUsers(), loadTransfers()]);
});
</script>

<style scoped>
.admin-panel {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.admin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.admin-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #303133;
}

.admin-sub {
  font-size: 13px;
  color: #909399;
}

.stats-row {
  row-gap: 12px;
}

.stat-card {
  height: 100%;
}

.stat-label {
  font-size: 13px;
  color: #909399;
}

.stat-value {
  margin: 6px 0;
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.stat-foot {
  font-size: 12px;
  color: #606266;
}

.main-card {
  border-radius: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.cell-primary {
  font-weight: 500;
  color: #303133;
  word-break: break-all;
}

.cell-sub {
  font-size: 12px;
  color: #909399;
  margin-top: 2px;
}

.pager {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.preset-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.quota-input-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.warn-text {
  margin-top: 6px;
  font-size: 12px;
  color: #e6a23c;
  line-height: 1.4;
}
</style>