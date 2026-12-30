/**
 * 分享协作逻辑：收到/发出的分享分页列表、创建分享（链接/成员）、链接解析、撤销、转存、下载与链接 URL 生成。
 */
import { computed, reactive, ref, watch, type Ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { fetchMe, createShare, listShares, resolveShareLink, revokeShare, saveShareToDrive, shareContentUrl } from "../api";
import type { FileItem, ShareCreatePayload, ShareItem } from "../types";
import { downloadSingle } from "../utils/download";
import { getShareId, parseShareToken, shareSite, shareUrl, type LinkInfo } from "../utils/share";

export interface SharesDeps {
  parentId: Ref<string>;
  files: Ref<FileItem[]>;
  onRefresh: () => void;
  token: Ref<string>;
  links: Map<string, LinkInfo>;
  clearLink: () => void;
}

export function useShares({ parentId, files, onRefresh, token: initialToken, links, clearLink }: SharesDeps) {
  const activeTab = ref<"received" | "sent" | "resolve">(initialToken.value ? "resolve" : "received");
  const loading = ref(false);
  const pageSize = 20;

  const receivedList = ref<ShareItem[]>([]);
  const receivedTotal = ref(0);
  const receivedPage = ref(1);

  const sentList = ref<ShareItem[]>([]);
  const sentTotal = ref(0);
  const sentPage = ref(1);

  const createVisible = ref(false);
  const creating = ref(false);
  const createForm = reactive<{
    fileId: string;
    mode: "LINK" | "MEMBER";
    recipientBy: "username" | "email";
    recipient: string;
    recipientName: string;
    expiresAt: Date;
  }>({
    fileId: "",
    mode: "LINK",
    recipientBy: "username", recipient: "", recipientName: "",
    expiresAt: new Date(Date.now() + 7 * 86400_000),
  });

  const linkResultVisible = ref(false);
  const createdLink = ref<LinkInfo | null>(null);

  const resolveForm = reactive({ token: "", code: "" });
  const resolving = ref(false);
  const resolvedShare = ref<ShareItem | null>(null);

  const saveVisible = ref(false);
  const saving = ref(false);
  const saveForm = reactive({ shareId: "", parentId: "root", name: "" });

  const shareableFiles = computed(() =>
    (files.value || []).filter((f) => !f?.kind || f.kind === "FILE")
  );

  async function loadReceived(page = receivedPage.value) {
    receivedPage.value = page;
    loading.value = true;
    try {
      const res = await listShares("received", page, pageSize);
      receivedList.value = Array.isArray(res) ? res : res?.items || [];
      receivedTotal.value = typeof res?.total === "number" ? res.total : receivedList.value.length;
    } catch {
      // HTTP 客户端统一提示。
    } finally {
      loading.value = false;
    }
  }

  async function loadSent(page = sentPage.value) {
    sentPage.value = page;
    loading.value = true;
    try {
      const res = await listShares("sent", page, pageSize);
      sentList.value = Array.isArray(res) ? res : res?.items || [];
      sentTotal.value = typeof res?.total === "number" ? res.total : sentList.value.length;
    } catch {
      // HTTP 客户端统一提示。
    } finally {
      loading.value = false;
    }
  }

  watch(activeTab, (name) => {
    if (name !== "resolve" && initialToken.value) clearLink();
    if (name === "received") loadReceived();
    else if (name === "sent") loadSent();
  });

  function refreshCurrent() {
    if (activeTab.value === "received") loadReceived();
    else if (activeTab.value === "sent") loadSent();
  }

  function setExpireDays(days: number) {
    createForm.expiresAt = new Date(Date.now() + days * 86400_000);
  }

  function openCreateDialog(fileId = "") {
    createForm.fileId = fileId || shareableFiles.value[0]?.id || "";
    createForm.mode = "LINK";
    createForm.recipientBy = "username";
    createForm.recipient = "";
    createForm.recipientName = "";
    createForm.expiresAt = new Date(Date.now() + 7 * 86400_000);
    createVisible.value = true;
  }

  /** 校验表单后创建分享；链接分享返回 token/code 时弹出结果弹窗，并切换到“发出的分享” */
  async function submitCreate() {
    if (creating.value) return;
    const fileId = createForm.fileId.trim();
    if (!fileId) {
      ElMessage.warning("请选择或输入要分享的文件");
      return;
    }
    if (createForm.mode === "MEMBER" && !createForm.recipientName) {
      ElMessage.warning("请先核对接收成员");
      return;
    }
    if (!createForm.expiresAt || createForm.expiresAt.getTime() <= Date.now()) {
      ElMessage.warning("请选择晚于当前时间的过期时间");
      return;
    }
    const payload: ShareCreatePayload = {
      fileId,
      mode: createForm.mode,
      expiresAt: createForm.expiresAt.toISOString(),
    };
    if (createForm.mode === "MEMBER") {
      payload.recipientBy = createForm.recipientBy;
      payload.recipient = createForm.recipient.trim();
      payload.recipientName = createForm.recipientName;
    } else {
      try { shareSite(); } catch {
        ElMessage.error("无法生成链接，请检查前端站点配置 VITE_PUBLIC_SITE_URL");
        return;
      }
    }
    creating.value = true;
    try {
      const res = await createShare(payload);
      createVisible.value = false;
      ElMessage.success("分享创建成功");
      if (payload.mode === "LINK" && res?.token && res?.code) {
        createdLink.value = { url: shareUrl(res.token), code: res.code, expiresAt: res.expiresAt };
        links.set(res.id, createdLink.value);
        linkResultVisible.value = true;
      }
      sentPage.value = 1;
      if (activeTab.value === "sent") await loadSent(1);
      else activeTab.value = "sent";
    } catch {
      // HTTP 客户端统一提示。
    } finally {
      creating.value = false;
    }
  }

  async function copyLinkInfo(link: LinkInfo, includeCode = true) {
    if (Date.parse(link.expiresAt) <= Date.now()) {
      ElMessage.warning("分享已过期，请重新创建");
      return;
    }
    try {
      await navigator.clipboard.writeText(includeCode ? `${link.url}\n提取码：${link.code}` : link.url);
      ElMessage.success(includeCode ? "已复制链接和提取码" : "已复制链接");
    } catch {
      ElMessage.warning("浏览器未允许复制，请手动复制");
    }
  }

  async function revokeShareRow(row: ShareItem) {
    const id = getShareId(row);
    if (!id) return;
    try {
      await ElMessageBox.confirm(`确认撤销分享「${row.name || id}」吗？`, "撤销确认", {
        type: "warning",
        confirmButtonText: "确认撤销",
        cancelButtonText: "取消",
      });
    } catch {
      return;
    }
    try {
      await revokeShare(id);
      links.delete(id);
      ElMessage.success("已撤销分享");
      await loadSent();
    } catch {
      // HTTP 客户端统一提示。
    }
  }

  /** 用令牌+提取码解析分享链接，成功后展示解析结果以授权下载或转存 */
  async function handleResolve() {
    if (resolving.value) return;
    const token = parseShareToken(resolveForm.token);
    const code = resolveForm.code.trim();
    if (!token || !/^\d{6}$/.test(code)) {
      ElMessage.warning("请输入有效分享链接或令牌，以及 6 位提取码");
      return;
    }
    resolving.value = true;
    resolvedShare.value = null;
    try {
      // Cookie 在同一浏览器的标签间共享，CSRF 只在各页内存中。先核对账号并刷新会话，禁止跨账号重放。
      await fetchMe();
      const result = await resolveShareLink(token, code);
      if (parseShareToken(resolveForm.token) === token && resolveForm.code.trim() === code) {
        resolvedShare.value = result;
        ElMessage.success("提取成功，可以下载或转存");
      }
    } catch {
      // HTTP 客户端统一显示服务端错误。
    } finally {
      resolving.value = false;
    }
  }

  function resetResolve() {
    if (initialToken.value) clearLink();
    resolveForm.token = "";
    resolveForm.code = "";
    resolvedShare.value = null;
  }

  async function downloadShare(id: string, name?: string) {
    if (!id) return;
    try {
      await downloadSingle(shareContentUrl(id), name);
    } catch (error) {
      ElMessage.error(error instanceof Error && !(error instanceof TypeError) ? error.message : "下载失败，请检查网络后重试");
    }
  }

  function openSaveDialog(item: ShareItem) {
    saveForm.shareId = getShareId(item);
    saveForm.parentId = parentId.value || "root";
    saveForm.name = item?.name || item?.fileName || "";
    saveVisible.value = true;
  }

  async function submitSave() {
    const name = saveForm.name.trim();
    const destParentId = saveForm.parentId.trim() || parentId.value || "root";
    if (!saveForm.shareId || !name) {
      ElMessage.warning("请填写保存后的文件名");
      return;
    }
    saving.value = true;
    try {
      await saveShareToDrive(saveForm.shareId, destParentId, name);
      saveVisible.value = false;
      ElMessage.success("转存成功");
      onRefresh();
    } catch {
      // HTTP 客户端统一提示。
    } finally {
      saving.value = false;
    }
  }

  watch(resolveForm, () => { resolvedShare.value = null; }, { flush: "sync" });
  watch(initialToken, (token) => {
    if (!token) return;
    resolveForm.token = token;
    resolveForm.code = "";
    activeTab.value = "resolve";
  }, { immediate: true });
  if (!initialToken.value) loadReceived();

  return {
    activeTab,
    loading,
    pageSize,
    receivedList,
    receivedTotal,
    receivedPage,
    sentList,
    sentTotal,
    sentPage,
    createVisible,
    creating,
    createForm,
    linkResultVisible,
    createdLink,
    resolveForm,
    resolving,
    resolvedShare,
    saveVisible,
    saving,
    saveForm,
    shareableFiles,
    loadReceived,
    loadSent,
    refreshCurrent,
    openCreateDialog,
    setExpireDays,
    submitCreate,
    copyLinkInfo,
    revokeShareRow,
    handleResolve,
    resetResolve,
    downloadShare,
    openSaveDialog,
    submitSave,
  };
}
