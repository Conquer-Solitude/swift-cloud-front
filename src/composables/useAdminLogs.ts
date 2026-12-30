/**
 * 管理后台审计日志逻辑：本地 localStorage 读写、日志追加、级别/关键字筛选、导出 JSON 与清空。
 */
import { computed, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import type { AuditLog, LogLevel } from "../types";
import { LOG_STORAGE_KEY } from "../utils/admin";

export function useAdminLogs(getOperator: () => string | undefined) {
  const logs = ref<AuditLog[]>(loadStoredLogs());
  const logFilter = reactive({ keyword: "", level: "ALL" });

  const errorLogCount = computed(() => logs.value.filter((l) => l.level === "ERROR").length);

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
      operator: getOperator() || "admin",
    };
    logs.value = [entry, ...logs.value].slice(0, 200);
    saveStoredLogs();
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

  return {
    logs,
    logFilter,
    errorLogCount,
    filteredLogs,
    addLog,
    exportLogs,
    clearLogs,
  };
}
