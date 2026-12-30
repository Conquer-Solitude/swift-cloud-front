/**
 * 管理后台用户管理逻辑：用户分页列表、角色/状态/关键字筛选、账号启停、配额调整弹窗（单位换算、预设、保存）及统计汇总。
 */
import { computed, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { listAdminUsers, updateAdminUser } from "../api";
import type { AdminUser, LogLevel, QuotaUnit } from "../types";
import { QUOTA_PRESETS, UNIT_FACTOR, extractError, formatAdminBytes } from "../utils/admin";

type AddLog = (level: LogLevel, action: string, target: string, detail: string) => void;

export function useAdminUsers(addLog: AddLog) {
  const users = ref<AdminUser[]>([]);
  const userTotal = ref(0);
  const userPage = ref(1);
  const userPageSize = ref(20);
  const usersLoading = ref(false);
  const userBusy = reactive<Record<string, boolean>>({});
  const userFilter = reactive({ keyword: "", role: "ALL", status: "ALL" });

  const quotaDialogVisible = ref(false);
  const quotaTarget = ref<AdminUser | null>(null);
  const quotaUnit = ref<QuotaUnit>("GB");
  const lastQuotaUnit = ref<QuotaUnit>("GB");
  const quotaInputValue = ref(1);
  const quotaSaving = ref(false);
  const quotaPresets = QUOTA_PRESETS;

  const enabledUserCount = computed(() => users.value.filter((u) => u.enabled).length);
  const disabledUserCount = computed(() => users.value.filter((u) => !u.enabled).length);
  const totalUsedBytes = computed(() => users.value.reduce((s, u) => s + (u.usedBytes || 0), 0));
  const totalReservedBytes = computed(() => users.value.reduce((s, u) => s + (u.reservedBytes || 0), 0));
  const totalQuotaBytes = computed(() => users.value.reduce((s, u) => s + (u.quotaBytes || 0), 0));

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

  const computedQuotaBytes = computed(() => {
    const val = Number(quotaInputValue.value);
    if (!Number.isFinite(val) || val < 0) return 0;
    return Math.round(val * UNIT_FACTOR[quotaUnit.value]);
  });

  async function loadUsers() {
    usersLoading.value = true;
    try {
      const res = await listAdminUsers(userPage.value, userPageSize.value);
      const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
      users.value = list.map((u: any) => ({
        ...u,
        enabled: u.enabled !== false,
        quotaBytes: Number(u.quotaBytes || 0),
        usedBytes: Number(u.usedBytes || 0),
        reservedBytes: Number(u.reservedBytes || 0),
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

  function handleUserPageChange(page: number) {
    userPage.value = page;
    loadUsers();
  }

  function handleUserSizeChange(size: number) {
    userPageSize.value = size;
    userPage.value = 1;
    loadUsers();
  }

  async function toggleUserEnabled(user: AdminUser, nextEnabled: boolean) {
    userBusy[user.id] = true;
    try {
      await updateAdminUser(user.id, { enabled: nextEnabled });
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

  function handleUnitChange(newUnit: QuotaUnit) {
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

  /** 保存配额：先校验为非负整数，成功后更新本地行数据并写入审计日志 */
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
      await updateAdminUser(target.id, { quotaBytes: nextQuota });
      target.quotaBytes = nextQuota;
      quotaDialogVisible.value = false;
      ElMessage.success(`已更新 ${target.username} 配额为 ${formatAdminBytes(nextQuota)}`);
      addLog(
        "SUCCESS",
        "调整配额",
        `${target.username} (${target.id})`,
        `${formatAdminBytes(oldQuota)} -> ${formatAdminBytes(nextQuota)} (${nextQuota} B)`
      );
    } catch (err) {
      const msg = extractError(err);
      ElMessage.error(`调整配额失败：${msg}`);
      addLog("ERROR", "调整配额", `${target.username} (${target.id})`, msg);
    } finally {
      quotaSaving.value = false;
    }
  }

  return {
    users,
    userTotal,
    userPage,
    userPageSize,
    usersLoading,
    userBusy,
    userFilter,
    quotaDialogVisible,
    quotaTarget,
    quotaUnit,
    quotaInputValue,
    quotaSaving,
    quotaPresets,
    enabledUserCount,
    disabledUserCount,
    totalUsedBytes,
    totalReservedBytes,
    totalQuotaBytes,
    filteredUsers,
    computedQuotaBytes,
    loadUsers,
    handleUserPageChange,
    handleUserSizeChange,
    toggleUserEnabled,
    openQuotaDialog,
    handleUnitChange,
    applyQuotaPreset,
    saveQuota,
  };
}
