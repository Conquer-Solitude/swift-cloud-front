/**
 * 传输中心逻辑：上传任务分页列表、文件选择、单 PUT 流式上传与断点续传（分片校验、RESUME、INIT/PAUSE/CANCEL 控制），页面卸载时中止任务并关闭 WSS 通道。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, type Ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { createSHA256 } from "hash-wasm";
import { createTransferChannel, getTransfer, instantUpload, listTransfers, streamUpload } from "../api";
import type { UploadJob, UploadTask } from "../types";

export const TRANSFER_STATE_LABELS: Record<string, string> = {
  UPLOADING: "上传中",
  PAUSED: "已暂停",
  COMPLETED: "已完成",
  CANCELLED: "已取消",
  CANCELED: "已取消",
  EXPIRED: "已过期",
  FAILED: "失败",
};

/**
 * 传输中心：任务列表 + 单 PUT 流式上传 + 暂停/取消/断点续传。
 */
export function useTransferUpload(parentId: Ref<string>, onRefresh: () => void) {
  const rows = ref<UploadTask[]>([]);
  const page = ref(1);
  const total = ref(0);
  const loading = ref(false);
  const picker = ref<HTMLInputElement>();
  const jobs = reactive(new Map<string, UploadJob>());
  const locked = reactive(new Set<string>());
  const table = computed(() => [
    ...Array.from(jobs.values(), (j) => j.task),
    ...rows.value.filter((t) => !jobs.has(t.id)),
  ]);

  let selected: UploadTask | undefined;
  let disposed = false;
  let sequence = 0;
  const channel = createTransferChannel();

  function report(e: any) {
    if (!disposed) ElMessage.error(e?.message || "操作失败");
  }

  function command(type: string, taskId = "", data: object = {}): Promise<UploadTask> {
    if (disposed) return Promise.reject(new Error("页面已关闭"));
    return channel.command(type, taskId, data);
  }

  /** 分页加载服务端任务；用递增序号丢弃过期响应，避免快速翻页时旧结果覆盖新结果 */
  async function load(p = page.value) {
    if (disposed) return;
    page.value = p;
    const seq = ++sequence;
    loading.value = true;
    try {
      const res = await listTransfers(p, 20);
      if (seq !== sequence) return;
      rows.value = res.items;
      total.value = res.total;
    } catch (e) {
      report(e);
    } finally {
      if (seq === sequence) loading.value = false;
    }
  }

  function choose(task?: UploadTask) {
    selected = task;
    if (picker.value) {
      picker.value.value = "";
      picker.value.click();
    }
  }

  function picked(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) void upload(file, selected);
  }

  /** 流式计算整文件 SHA-256（用于秒传查重），每 8 MiB 读取一段并检查是否已中止 */
  async function hashWholeFile(file: File, signal: AbortSignal): Promise<string> {
    const hasher = await createSHA256();
    hasher.init();
    const step = 8 * 1024 * 1024;
    for (let start = 0; start < file.size; start += step) {
      signal.throwIfAborted();
      const bytes = new Uint8Array(await file.slice(start, start + step).arrayBuffer());
      hasher.update(bytes);
    }
    signal.throwIfAborted();
    return hasher.digest("hex");
  }

  /**
   * 上传/续传主流程：
   * 0. 新文件上传前先计算整文件 SHA-256 并调用秒传接口，命中则直接创建文件记录，不再上传；续传任务跳过查重；
   * 1. 新任务通过 WSS INIT 创建，续传任务通过 GET /transfers/{id} 获取已有任务；
   * 2. 用 hash-wasm 对已完成分片重新计算 SHA-256 并与 completedChunks 比对，防止本地文件被替换；
   * 3. PAUSED 任务先发送 RESUME 再重新校验；
   * 4. 用单个 PUT 请求从 confirmedBytes 偏移处流式上传剩余内容（file.slice(offset)）。
   */
  async function upload(file: File, previous?: UploadTask) {
    let id = previous?.id || "";
    if (id && (jobs.has(id) || locked.has(id))) return;
    if (previous && (file.name !== previous.name || file.size !== previous.size)) {
      ElMessage.warning("请选择与原任务名称和大小一致的文件");
      return;
    }
    const ctrl = new AbortController();
    const signal = ctrl.signal;
    if (id) locked.add(id);
    try {
      if (!previous) {
        // 秒传：仅对新上传的文件计算摘要并查重；命中的文件由服务端直接创建记录
        const digest = await hashWholeFile(file, signal);
        if (disposed) return;
        const instant = await instantUpload({
          sha256: digest,
          size: file.size,
          name: file.name,
          parentId: parentId.value,
        });
        if (disposed) return;
        if (instant?.instant) {
          ElMessage.success(`${file.name} 秒传成功`);
          onRefresh();
          void load(1);
          return;
        }
      }
      let t: UploadTask = previous
        ? await getTransfer(id)
        : await command("INIT", "", {
            parentId: parentId.value,
            name: file.name,
            size: file.size,
          });
      if (disposed) return;
      id = t.id;
      if (!["PAUSED", "UPLOADING"].includes(t.state))
        throw new Error("当前任务无法续传");
      if (t.name !== file.name || t.size !== file.size || t.chunkSize <= 0)
        throw new Error("文件或分片参数不匹配");

      const job = reactive<UploadJob>({ task: t, ctrl, stage: "校验文件" });
      jobs.set(id, job);
      locked.delete(id);
      const chunkSize = t.chunkSize;
      const verified = new Map<number, string>();

      async function read(index: number) {
        signal.throwIfAborted();
        const start = index * chunkSize;
        const bytes = new Uint8Array(
          await file.slice(start, start + chunkSize).arrayBuffer()
        );
        signal.throwIfAborted();
        return bytes;
      }

      async function verify() {
        const completed = new Set<number>();
        for (const { index, sha256 } of t.completedChunks) {
          const hash =
            verified.get(index) ||
            (await createSHA256()).init().update(await read(index)).digest("hex");
          if (hash !== sha256.toLowerCase())
            throw new Error("文件内容与已上传分片不一致");
          verified.set(index, hash);
          completed.add(index);
        }
        return completed;
      }

      await verify();
      signal.throwIfAborted();
      if (t.state === "PAUSED") {
        locked.add(id);
        t = await command("RESUME", id);
        signal.throwIfAborted();
        job.task = t;
        locked.delete(id);
        if (t.state !== "UPLOADING" || t.chunkSize !== chunkSize)
          throw new Error("无法恢复任务，请刷新后重试");
        await verify();
      }

      signal.throwIfAborted();
      locked.add(id);
      job.stage = "单请求流式上传中";
      const offset = t.confirmedBytes;
      const result = (await streamUpload(id, offset, file.slice(offset), signal)) as UploadTask;
      if (result.state !== "COMPLETED") throw new Error("任务未完成");
      job.task = result;
      if (!disposed) {
        ElMessage.success(`${file.name} 上传完成`);
        onRefresh();
      }
    } catch (e) {
      if (!signal.aborted) report(e);
    } finally {
      if (!signal.aborted) {
        if (id) {
          jobs.delete(id);
          locked.delete(id);
        }
        void load(previous ? page.value : 1);
      }
    }
  }

  /** 暂停/取消任务：取消时先确认，再中止本地 PUT 请求并通过 WSS 下发控制指令 */
  async function control(t: UploadTask, type: "PAUSE" | "CANCEL") {
    const id = t.id;
    if (locked.has(id)) return;
    if (type === "CANCEL") {
      try {
        await ElMessageBox.confirm(`确定取消上传「${t.name}」？`, "取消任务", {
          type: "warning",
          confirmButtonText: "取消上传",
          cancelButtonText: "返回",
        });
      } catch {
        return;
      }
    }
    if (locked.has(id) || disposed) return;
    locked.add(id);
    jobs.get(id)?.ctrl.abort();
    try {
      const result = await command(type, id);
      const index = rows.value.findIndex((r) => r.id === id);
      if (index >= 0) rows.value[index] = result;
      ElMessage.success(type === "PAUSE" ? "已暂停" : "已取消");
    } catch (e) {
      report(e);
    } finally {
      jobs.delete(id);
      locked.delete(id);
      void load();
    }
  }

  onMounted(() => load());
  onBeforeUnmount(() => {
    disposed = true;
    jobs.forEach((j) => j.ctrl.abort());
    channel.close();
  });

  return {
    rows,
    page,
    total,
    loading,
    picker,
    jobs,
    locked,
    table,
    load,
    choose,
    picked,
    upload,
    control,
  };
}
