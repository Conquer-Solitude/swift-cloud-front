/**
 * 管理后台传输任务逻辑：任务分页列表、状态/关键字筛选、详情查看、单个清理与批量清理可清理任务及统计。
 */
import { computed, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { deleteAdminTransfer, listAdminTransfers } from "../api";
import type { AdminTransferTask, LogLevel } from "../types";
import { canCleanTransfer, extractError, normalizeState } from "../utils/admin";

type AddLog = (level: LogLevel, action: string, target: string, detail: string) => void;

const ACTIVE_STATES = ["UPLOADING", "PAUSED", "INIT", "PENDING"];

export function useAdminTransfers(addLog: AddLog) {
  const transfers = ref<AdminTransferTask[]>([]);
  const transferTotal = ref(0);
  const transferPage = ref(1);
  const transferPageSize = ref(20);
  const transfersLoading = ref(false);
  const batchCleaning = ref(false);
  const transferBusy = reactive<Record<string, boolean>>({});
  const transferFilter = reactive({ keyword: "", state: "ALL" });

  const detailDialogVisible = ref(false);
  const selectedTransfer = ref<AdminTransferTask | null>(null);

  const activeTransferCount = computed(
    () =>
      transfers.value.filter((t) => ACTIVE_STATES.includes((t.state || "").toUpperCase())).length
  );
  const cleanableTransfers = computed(() => transfers.value.filter((t) => canCleanTransfer(t.state)));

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

  async function loadTransfers() {
    transfersLoading.value = true;
    try {
      const res = await listAdminTransfers(transferPage.value, transferPageSize.value);
      const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
      transfers.value = list.map((t: any) => ({
        ...t,
        size: Number(t.size || 0),
        confirmedBytes: Number(t.confirmedBytes || 0),
        chunkSize: t.chunkSize ? Number(t.chunkSize) : undefined,
        totalChunks: t.totalChunks ? Number(t.totalChunks) : undefined,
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

  function handleTransferPageChange(page: number) {
    transferPage.value = page;
    loadTransfers();
  }

  function handleTransferSizeChange(size: number) {
    transferPageSize.value = size;
    transferPage.value = 1;
    loadTransfers();
  }

  function openTransferDetail(task: AdminTransferTask) {
    selectedTransfer.value = task;
    detailDialogVisible.value = true;
  }

  async function cleanTransfer(task: AdminTransferTask) {
    if (!canCleanTransfer(task.state)) {
      ElMessage.warning("禁止删除活跃任务");
      return;
    }
    transferBusy[task.id] = true;
    try {
      await deleteAdminTransfer(task.id);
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

  /** 批量清理本页所有“已取消/已过期/已失败”任务，逐个调用删除接口并统计成功/失败数量 */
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
          await deleteAdminTransfer(task.id);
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

  return {
    transfers,
    transferTotal,
    transferPage,
    transferPageSize,
    transfersLoading,
    batchCleaning,
    transferBusy,
    transferFilter,
    detailDialogVisible,
    selectedTransfer,
    activeTransferCount,
    cleanableTransfers,
    filteredTransfers,
    loadTransfers,
    handleTransferPageChange,
    handleTransferSizeChange,
    openTransferDetail,
    cleanTransfer,
    cleanAllCleanable,
  };
}
