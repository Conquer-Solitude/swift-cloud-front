/**
 * 文件浏览状态逻辑：当前导航、面包屑、搜索、文件与回收站列表加载、刷新与状态重置。
 */
import { computed, ref, type Ref } from "vue";
import { listFiles, listTrash } from "../api";
import type { Breadcrumb, FileItem, NavKey, UserProfile } from "../types";
import { sortItems } from "../utils/format";

export interface FileBrowserDeps {
  user: Ref<UserProfile | null>;
  loadMe: (silent?: boolean) => Promise<boolean>;
}

export function useFileBrowser({ user, loadMe }: FileBrowserDeps) {
  const activeNav = ref<NavKey>("files");
  const currentParentId = ref("root");
  const breadcrumbs = ref<Breadcrumb[]>([{ id: "root", name: "全部文件" }]);
  const searchQuery = ref("");
  const activeSearch = ref("");

  const files = ref<FileItem[]>([]);
  const filesLoading = ref(false);
  const trash = ref<FileItem[]>([]);
  const trashLoading = ref(false);

  const currentFolderLabel = computed(
    () => breadcrumbs.value[breadcrumbs.value.length - 1]?.name || "全部文件"
  );

  const navTitle = computed(() => {
    const map: Record<NavKey, string> = {
      files: "全部文件",
      transfer: "传输中心",
      sharing: "分享协作",
      trash: "回收站",
      admin: "管理后台",
    };
    return map[activeNav.value];
  });

  async function loadFiles() {
    if (!user.value) return;
    filesLoading.value = true;
    try {
      const res = await listFiles({
        page: 1,
        pageSize: 100,
        parentId: currentParentId.value,
        q: activeSearch.value || undefined,
      });
      files.value = sortItems(Array.isArray(res) ? res : res?.items || []);
    } finally {
      filesLoading.value = false;
    }
  }

  async function loadTrash() {
    if (!user.value) return;
    trashLoading.value = true;
    try {
      const res = await listTrash(1, 100);
      trash.value = Array.isArray(res) ? res : res?.items || [];
    } finally {
      trashLoading.value = false;
    }
  }

  /** 并行刷新用户信息、当前目录文件，以及回收站标签页下的回收站列表 */
  async function refreshAll() {
    await Promise.all([
      loadMe(true),
      loadFiles(),
      activeNav.value === "trash" ? loadTrash() : Promise.resolve(),
    ]);
  }

  function switchNav(key: NavKey) {
    if (key === "admin" && user.value?.role !== "ADMIN") return;
    activeNav.value = key;
    if (key === "files") loadFiles();
    if (key === "trash") loadTrash();
  }

  /** 进入文件夹；若处于搜索状态，则清除搜索并把面包屑重置为 根目录 > 该文件夹 */
  function openFolder(row: FileItem) {
    if (row.kind !== "FOLDER") return;
    if (activeSearch.value) {
      activeSearch.value = "";
      searchQuery.value = "";
      breadcrumbs.value = [
        { id: "root", name: "全部文件" },
        { id: row.id, name: row.name },
      ];
    } else {
      breadcrumbs.value.push({ id: row.id, name: row.name });
    }
    currentParentId.value = row.id;
    loadFiles();
  }

  function jumpBreadcrumb(idx: number) {
    breadcrumbs.value = breadcrumbs.value.slice(0, idx + 1);
    currentParentId.value = breadcrumbs.value[idx].id;
    activeSearch.value = "";
    searchQuery.value = "";
    loadFiles();
  }

  function runSearch() {
    activeNav.value = "files";
    activeSearch.value = searchQuery.value.trim();
    loadFiles();
  }

  function clearSearch() {
    searchQuery.value = "";
    activeSearch.value = "";
    loadFiles();
  }

  /** 登录成功 / 退出登录后恢复默认目录状态 */
  function resetBrowser() {
    activeNav.value = "files";
    currentParentId.value = "root";
    breadcrumbs.value = [{ id: "root", name: "全部文件" }];
    activeSearch.value = "";
    searchQuery.value = "";
  }

  function clearContent() {
    files.value = [];
    trash.value = [];
  }

  return {
    activeNav,
    currentParentId,
    breadcrumbs,
    searchQuery,
    activeSearch,
    files,
    filesLoading,
    trash,
    trashLoading,
    currentFolderLabel,
    navTitle,
    loadFiles,
    loadTrash,
    refreshAll,
    switchNav,
    openFolder,
    jumpBreadcrumb,
    runSearch,
    clearSearch,
    resetBrowser,
    clearContent,
  };
}
