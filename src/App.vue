<script setup lang="ts">
import { ref, reactive, computed, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "./api";
import Transfer from "./Transfer.vue";
import Sharing from "./Sharing.vue";
import Admin from "./Admin.vue";

interface UserProfile {
  id: string;
  username: string;
  role: "USER" | "ADMIN";
  quotaBytes: number;
  usedBytes: number;
  reservedBytes: number;
  csrfToken?: string;
}

interface FileItem {
  id: string;
  parentId: string;
  name: string;
  kind: "FILE" | "FOLDER";
  size: number;
  updatedAt: string;
  deletedAt?: string;
}

type NavKey = "files" | "transfer" | "sharing" | "trash" | "admin";

const authChecked = ref(false);
const user = ref<UserProfile | null>(null);
const authTab = ref<"login" | "register">("login");
const authLoading = ref(false);
const authForm = reactive({ username: "", password: "", confirm: "" });

const activeNav = ref<NavKey>("files");
const currentParentId = ref("root");
const breadcrumbs = ref<{ id: string; name: string }[]>([{ id: "root", name: "全部文件" }]);
const searchQuery = ref("");
const activeSearch = ref("");

const files = ref<FileItem[]>([]);
const filesLoading = ref(false);
const trash = ref<FileItem[]>([]);
const trashLoading = ref(false);

const folderDialog = reactive({ visible: false, name: "", submitting: false });
const opDialog = reactive({
  visible: false,
  mode: "move" as "move" | "copy",
  target: null as FileItem | null,
  destId: "root",
  destCrumbs: [{ id: "root", name: "全部文件" }] as { id: string; name: string }[],
  folders: [] as FileItem[],
  loading: false,
  submitting: false,
  newName: "",
});
const profileDialog = reactive({
  visible: false,
  oldPassword: "",
  newPassword: "",
  confirmPassword: "",
  submitting: false,
});

const quotaPercent = computed(() => {
  if (!user.value || !user.value.quotaBytes) return 0;
  const totalUsed = (user.value.usedBytes || 0) + (user.value.reservedBytes || 0);
  return Math.min(100, Math.round((totalUsed / user.value.quotaBytes) * 100));
});

const quotaColor = computed(() => {
  if (quotaPercent.value >= 90) return "#ef4444";
  if (quotaPercent.value >= 75) return "#f59e0b";
  return "#38bdf8";
});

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

function formatBytes(n?: number): string {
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

function formatTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function sortItems(list: FileItem[]): FileItem[] {
  return [...list].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "FOLDER" ? -1 : 1;
    return (b.updatedAt || "").localeCompare(a.updatedAt || "");
  });
}

async function loadMe(silent = false): Promise<boolean> {
  try {
    user.value = await api("/me");
    return true;
  } catch {
    if (!silent) user.value = null;
    return false;
  } finally {
    authChecked.value = true;
  }
}

async function loadFiles() {
  if (!user.value) return;
  filesLoading.value = true;
  try {
    const qs = new URLSearchParams({ page: "1", pageSize: "100" });
    if (activeSearch.value) {
      qs.set("q", activeSearch.value);
    } else {
      qs.set("parentId", currentParentId.value);
    }
    const res = await api(`/files?${qs.toString()}`);
    files.value = sortItems(Array.isArray(res) ? res : res?.items || []);
  } finally {
    filesLoading.value = false;
  }
}

async function loadTrash() {
  if (!user.value) return;
  trashLoading.value = true;
  try {
    const res = await api("/trash?page=1&pageSize=100");
    trash.value = Array.isArray(res) ? res : res?.items || [];
  } finally {
    trashLoading.value = false;
  }
}

async function refreshAll() {
  await Promise.all([
    loadMe(true),
    loadFiles(),
    activeNav.value === "trash" ? loadTrash() : Promise.resolve(),
  ]);
}

async function handleAuthSubmit() {
  const username = authForm.username.trim();
  const password = authForm.password;
  if (!username || !password) {
    ElMessage.warning("请输入用户名和密码");
    return;
  }
  if (authTab.value === "register" && password !== authForm.confirm) {
    ElMessage.warning("两次输入的密码不一致");
    return;
  }
  authLoading.value = true;
  try {
    if (authTab.value === "register") {
      await api("/auth/register", "POST", { username, password });
      ElMessage.success("注册成功，正在自动登录");
    }
    await api("/auth/login", "POST", { username, password });
    authForm.password = "";
    authForm.confirm = "";
    await loadMe();
    activeNav.value = "files";
    currentParentId.value = "root";
    breadcrumbs.value = [{ id: "root", name: "全部文件" }];
    activeSearch.value = "";
    searchQuery.value = "";
    await loadFiles();
  } finally {
    authLoading.value = false;
  }
}

async function handleLogout() {
  try {
    await api("/auth/logout", "POST");
  } finally {
    user.value = null;
    files.value = [];
    trash.value = [];
    activeNav.value = "files";
    currentParentId.value = "root";
    breadcrumbs.value = [{ id: "root", name: "全部文件" }];
    ElMessage.success("已退出登录");
  }
}

function switchNav(key: NavKey) {
  if (key === "admin" && user.value?.role !== "ADMIN") return;
  activeNav.value = key;
  if (key === "files") loadFiles();
  if (key === "trash") loadTrash();
}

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

function openNewFolder() {
  folderDialog.name = "";
  folderDialog.visible = true;
}

async function submitNewFolder() {
  const name = folderDialog.name.trim();
  if (!name) {
    ElMessage.warning("请输入文件夹名称");
    return;
  }
  folderDialog.submitting = true;
  try {
    await api("/folders", "POST", { parentId: currentParentId.value, name });
    ElMessage.success("文件夹创建成功");
    folderDialog.visible = false;
    await loadFiles();
  } finally {
    folderDialog.submitting = false;
  }
}

function downloadFile(row: FileItem) {
  const a = document.createElement("a");
  a.href = `/api/v1/files/${encodeURIComponent(row.id)}/content`;
  a.download = row.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function renameItem(row: FileItem) {
  try {
    const { value } = await ElMessageBox.prompt("请输入新名称", "重命名", {
      inputValue: row.name,
      confirmButtonText: "保存",
      cancelButtonText: "取消",
      inputValidator: (v) => (v && v.trim() ? true : "名称不能为空"),
    });
    const name = value.trim();
    if (name === row.name) return;
    await api(`/files/${encodeURIComponent(row.id)}`, "PATCH", { name });
    ElMessage.success("重命名成功");
    await loadFiles();
  } catch {
    // cancelled
  }
}

async function loadPickerFolders(parentId: string) {
  opDialog.loading = true;
  try {
    const res = await api(`/files?parentId=${encodeURIComponent(parentId)}&page=1&pageSize=100`);
    const list: FileItem[] = Array.isArray(res) ? res : res?.items || [];
    opDialog.folders = list.filter(
      (item) => item.kind === "FOLDER" && !(opDialog.mode === "move" && item.id === opDialog.target?.id)
    );
  } finally {
    opDialog.loading = false;
  }
}

function openMoveOrCopy(row: FileItem, mode: "move" | "copy") {
  opDialog.mode = mode;
  opDialog.target = row;
  opDialog.destId = "root";
  opDialog.destCrumbs = [{ id: "root", name: "全部文件" }];
  opDialog.newName = mode === "copy" ? `${row.name} - 副本` : row.name;
  opDialog.visible = true;
  loadPickerFolders("root");
}

function enterPickerFolder(folder: FileItem) {
  opDialog.destId = folder.id;
  opDialog.destCrumbs.push({ id: folder.id, name: folder.name });
  loadPickerFolders(folder.id);
}

function jumpPickerCrumb(idx: number) {
  opDialog.destCrumbs = opDialog.destCrumbs.slice(0, idx + 1);
  opDialog.destId = opDialog.destCrumbs[idx].id;
  loadPickerFolders(opDialog.destId);
}

async function submitMoveOrCopy() {
  if (!opDialog.target) return;
  if (opDialog.mode === "copy" && !opDialog.newName.trim()) {
    ElMessage.warning("请输入目标名称");
    return;
  }
  opDialog.submitting = true;
  try {
    const id = encodeURIComponent(opDialog.target.id);
    if (opDialog.mode === "move") {
      await api(`/files/${id}`, "PATCH", { parentId: opDialog.destId });
      ElMessage.success("移动成功");
    } else {
      await api(`/files/${id}/copy`, "POST", {
        parentId: opDialog.destId,
        name: opDialog.newName.trim(),
      });
      ElMessage.success("复制成功");
    }
    opDialog.visible = false;
    await refreshAll();
  } finally {
    opDialog.submitting = false;
  }
}

async function deleteItem(row: FileItem) {
  try {
    await ElMessageBox.confirm(`确定将“${row.name}”移入回收站吗？`, "移入回收站", {
      type: "warning",
      confirmButtonText: "移入回收站",
      cancelButtonText: "取消",
    });
    await api(`/files/${encodeURIComponent(row.id)}`, "DELETE");
    ElMessage.success("已移入回收站");
    await refreshAll();
  } catch {
    // cancelled
  }
}

async function restoreTrash(row: FileItem) {
  try {
    const { value } = await ElMessageBox.prompt("可直接恢复，或指定新名称：", "恢复文件", {
      inputValue: row.name,
      confirmButtonText: "恢复",
      cancelButtonText: "取消",
      inputValidator: (v) => (v && v.trim() ? true : "名称不能为空"),
    });
    const name = value.trim();
    const body = name && name !== row.name ? { name } : {};
    await api(`/trash/${encodeURIComponent(row.id)}/restore`, "POST", body);
    ElMessage.success("恢复成功");
    await refreshAll();
  } catch {
    // cancelled
  }
}

async function purgeTrash(row: FileItem) {
  try {
    await ElMessageBox.confirm(`确定彻底删除“${row.name}”吗？此操作无法撤销。`, "彻底删除", {
      type: "error",
      confirmButtonText: "彻底删除",
      cancelButtonText: "取消",
    });
    await api(`/trash/${encodeURIComponent(row.id)}`, "DELETE");
    ElMessage.success("已彻底删除");
    await refreshAll();
  } catch {
    // cancelled
  }
}

function openProfile() {
  profileDialog.oldPassword = "";
  profileDialog.newPassword = "";
  profileDialog.confirmPassword = "";
  profileDialog.visible = true;
}

async function submitPassword() {
  if (!profileDialog.oldPassword || !profileDialog.newPassword) {
    ElMessage.warning("请填写原密码和新密码");
    return;
  }
  if (profileDialog.newPassword !== profileDialog.confirmPassword) {
    ElMessage.warning("两次输入的新密码不一致");
    return;
  }
  profileDialog.submitting = true;
  try {
    await api("/me/password", "PATCH", {
      oldPassword: profileDialog.oldPassword,
      newPassword: profileDialog.newPassword,
    });
    ElMessage.success("密码修改成功");
    profileDialog.visible = false;
  } finally {
    profileDialog.submitting = false;
  }
}

onMounted(async () => {
  const ok = await loadMe();
  if (ok) await loadFiles();
});
</script>

<template>
  <div v-if="!authChecked" class="boot-screen">
    <div class="boot-card">
      <div class="brand-badge">SC</div>
      <div class="boot-title">SwiftCloud 私有网盘</div>
      <div class="boot-sub">正在校验会话状态...</div>
    </div>
  </div>

  <div v-else-if="!user" class="auth-page">
    <div class="auth-card">
      <div class="auth-brand">
        <div class="brand-badge lg">SC</div>
        <div>
          <h1>SwiftCloud</h1>
          <p>安全可控的企业级私有云盘</p>
        </div>
      </div>

      <el-tabs v-model="authTab" stretch class="auth-tabs">
        <el-tab-pane label="账号登录" name="login" />
        <el-tab-pane label="注册账号" name="register" />
      </el-tabs>

      <el-form label-position="top" @submit.prevent="handleAuthSubmit">
        <el-form-item label="用户名">
          <el-input
            v-model="authForm.username"
            placeholder="请输入用户名"
            size="large"
            autocomplete="username"
          />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="authForm.password"
            type="password"
            show-password
            placeholder="请输入密码"
            size="large"
            autocomplete="current-password"
          />
        </el-form-item>
        <el-form-item v-if="authTab === 'register'" label="确认密码">
          <el-input
            v-model="authForm.confirm"
            type="password"
            show-password
            placeholder="请再次输入密码"
            size="large"
            autocomplete="new-password"
          />
        </el-form-item>
        <el-button
          type="primary"
          size="large"
          class="auth-submit"
          :loading="authLoading"
          native-type="submit"
        >
          {{ authTab === "login" ? "立即登录" : "注册并登录" }}
        </el-button>
      </el-form>
    </div>
  </div>

  <div v-else class="app-shell">
    <aside class="sidebar">
      <div class="sidebar-brand">
        <div class="brand-badge">SC</div>
        <div class="brand-text">
          <div class="brand-name">SwiftCloud</div>
          <div class="brand-sub">私有云工作台</div>
        </div>
      </div>

      <nav class="side-nav">
        <button
          class="nav-item"
          :class="{ active: activeNav === 'files' }"
          @click="switchNav('files')"
        >
          <span class="nav-dot" />全部文件
        </button>
        <button
          class="nav-item"
          :class="{ active: activeNav === 'transfer' }"
          @click="switchNav('transfer')"
        >
          <span class="nav-dot" />传输中心
        </button>
        <button
          class="nav-item"
          :class="{ active: activeNav === 'sharing' }"
          @click="switchNav('sharing')"
        >
          <span class="nav-dot" />分享协作
        </button>
        <button
          class="nav-item"
          :class="{ active: activeNav === 'trash' }"
          @click="switchNav('trash')"
        >
          <span class="nav-dot" />回收站
        </button>
        <button
          v-if="user.role === 'ADMIN'"
          class="nav-item"
          :class="{ active: activeNav === 'admin' }"
          @click="switchNav('admin')"
        >
          <span class="nav-dot" />管理后台
        </button>
      </nav>

      <div class="sidebar-footer">
        <div class="quota-box">
          <div class="quota-head">
            <span>存储空间</span>
            <span>{{ quotaPercent }}%</span>
          </div>
          <el-progress
            :percentage="quotaPercent"
            :color="quotaColor"
            :stroke-width="6"
            :show-text="false"
          />
          <div class="quota-meta">
            <span>已用 {{ formatBytes(user.usedBytes) }}</span>
            <span>共 {{ formatBytes(user.quotaBytes) }}</span>
          </div>
          <div v-if="user.reservedBytes > 0" class="quota-reserved">
            传输预留 {{ formatBytes(user.reservedBytes) }}
          </div>
        </div>

        <div class="user-card">
          <div class="user-avatar">{{ user.username.slice(0, 1).toUpperCase() }}</div>
          <div class="user-info">
            <div class="user-name">{{ user.username }}</div>
            <div class="user-role">{{ user.role === "ADMIN" ? "系统管理员" : "普通成员" }}</div>
          </div>
          <el-button link class="side-link" @click="openProfile">设置</el-button>
        </div>
      </div>
    </aside>

    <div class="workspace">
      <header class="topbar">
        <div class="topbar-left">
          <h2 class="page-title">{{ navTitle }}</h2>
          <el-tag v-if="activeNav === 'transfer'" size="small" effect="plain">
            上传目标：{{ currentFolderLabel }}
          </el-tag>
        </div>

        <div class="topbar-right">
          <div class="search-box">
            <el-input
              v-model="searchQuery"
              placeholder="搜索我的文件..."
              clearable
              @keyup.enter="runSearch"
              @clear="clearSearch"
            >
              <template #append>
                <el-button @click="runSearch">搜索</el-button>
              </template>
            </el-input>
          </div>
          <el-button @click="openProfile">个人设置</el-button>
          <el-button type="danger" plain @click="handleLogout">退出</el-button>
        </div>
      </header>

      <main class="main-body">
        <section v-show="activeNav === 'files'" class="panel">
          <div class="panel-bar">
            <div class="crumb-wrap">
              <template v-if="activeSearch">
                <span class="search-tag">搜索：“{{ activeSearch }}”</span>
                <el-button link type="primary" @click="clearSearch">返回当前目录</el-button>
              </template>
              <el-breadcrumb v-else separator="/">
                <el-breadcrumb-item v-for="(c, idx) in breadcrumbs" :key="c.id">
                  <a
                    class="crumb-link"
                    :class="{ current: idx === breadcrumbs.length - 1 }"
                    @click.prevent="jumpBreadcrumb(idx)"
                  >
                    {{ c.name }}
                  </a>
                </el-breadcrumb-item>
              </el-breadcrumb>
            </div>

            <div class="bar-actions">
              <el-button type="primary" @click="switchNav('transfer')">上传文件</el-button>
              <el-button @click="openNewFolder">新建文件夹</el-button>
              <el-button @click="loadFiles">刷新</el-button>
            </div>
          </div>

          <el-table
            :data="files"
            v-loading="filesLoading"
            class="file-table"
            empty-text="当前目录暂无内容"
          >
            <el-table-column label="名称" min-width="260">
              <template #default="{ row }">
                <div
                  class="name-cell"
                  :class="{ clickable: row.kind === 'FOLDER' }"
                  @click="row.kind === 'FOLDER' ? openFolder(row) : downloadFile(row)"
                >
                  <svg v-if="row.kind === 'FOLDER'" class="item-ico folder" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M10 4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6z"
                    />
                  </svg>
                  <svg v-else class="item-ico file" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm1 7V3.5L18.5 9H15z"
                    />
                  </svg>
                  <span class="item-name">{{ row.name }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="类型" width="96">
              <template #default="{ row }">
                <el-tag size="small" :type="row.kind === 'FOLDER' ? 'warning' : 'info'" effect="plain">
                  {{ row.kind === "FOLDER" ? "文件夹" : "文件" }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column label="大小" width="120">
              <template #default="{ row }">
                {{ row.kind === "FOLDER" ? "-" : formatBytes(row.size) }}
              </template>
            </el-table-column>

            <el-table-column label="更新时间" width="170">
              <template #default="{ row }">{{ formatTime(row.updatedAt) }}</template>
            </el-table-column>

            <el-table-column label="操作" width="270" fixed="right">
              <template #default="{ row }">
                <el-button
                  v-if="row.kind === 'FILE'"
                  link
                  type="primary"
                  @click="downloadFile(row)"
                >
                  下载
                </el-button>
                <el-button v-else link type="primary" @click="openFolder(row)">打开</el-button>
                <el-button link type="primary" @click="renameItem(row)">重命名</el-button>
                <el-button link type="primary" @click="openMoveOrCopy(row, 'move')">移动</el-button>
                <el-button link type="primary" @click="openMoveOrCopy(row, 'copy')">复制</el-button>
                <el-button link type="danger" @click="deleteItem(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-show="activeNav === 'transfer'" class="panel">
          <Transfer :parent-id="currentParentId" @refresh="refreshAll" />
        </section>

        <section v-if="activeNav === 'sharing'" class="panel">
          <Sharing :parent-id="currentParentId" :files="files" @refresh="refreshAll" />
        </section>

        <section v-show="activeNav === 'trash'" class="panel">
          <div class="panel-bar">
            <div class="trash-tip">回收站中的项目可恢复至原目录，彻底删除后将释放配额。</div>
            <el-button @click="loadTrash">刷新</el-button>
          </div>

          <el-table
            :data="trash"
            v-loading="trashLoading"
            class="file-table"
            empty-text="回收站为空"
          >
            <el-table-column prop="name" label="名称" min-width="240" />
            <el-table-column label="类型" width="96">
              <template #default="{ row }">
                <el-tag size="small" :type="row.kind === 'FOLDER' ? 'warning' : 'info'" effect="plain">
                  {{ row.kind === "FOLDER" ? "文件夹" : "文件" }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="大小" width="120">
              <template #default="{ row }">
                {{ row.kind === "FOLDER" ? "-" : formatBytes(row.size) }}
              </template>
            </el-table-column>
            <el-table-column label="删除时间" width="170">
              <template #default="{ row }">{{ formatTime(row.deletedAt || row.updatedAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="170" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="restoreTrash(row)">恢复</el-button>
                <el-button link type="danger" @click="purgeTrash(row)">彻底删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="user.role === 'ADMIN' && activeNav === 'admin'" class="panel">
          <Admin :parent-id="currentParentId" @refresh="refreshAll" />
        </section>
      </main>
    </div>

    <el-dialog v-model="folderDialog.visible" title="新建文件夹" width="420px">
      <el-form @submit.prevent="submitNewFolder">
        <el-form-item label="当前位置">
          <span>{{ currentFolderLabel }}</span>
        </el-form-item>
        <el-form-item label="名称">
          <el-input v-model="folderDialog.name" placeholder="请输入文件夹名称" autofocus />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="folderDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="folderDialog.submitting" @click="submitNewFolder">
          创建
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="opDialog.visible"
      :title="opDialog.mode === 'move' ? '移动到目录' : '复制到目录'"
      width="500px"
    >
      <div class="picker-crumbs">
        <el-breadcrumb separator="/">
          <el-breadcrumb-item v-for="(c, idx) in opDialog.destCrumbs" :key="c.id">
            <a class="crumb-link" @click.prevent="jumpPickerCrumb(idx)">{{ c.name }}</a>
          </el-breadcrumb-item>
        </el-breadcrumb>
      </div>
      <div class="picker-list" v-loading="opDialog.loading">
        <div
          v-for="f in opDialog.folders"
          :key="f.id"
          class="picker-item"
          @click="enterPickerFolder(f)"
        >
          <span>📁 {{ f.name }}</span>
          <span class="picker-enter">进入 →</span>
        </div>
        <div v-if="!opDialog.loading && opDialog.folders.length === 0" class="picker-empty">
          当前目录下无子文件夹，可直接选择此处
        </div>
      </div>
      <el-form v-if="opDialog.mode === 'copy'" label-position="top" class="copy-name-form">
        <el-form-item label="副本名称">
          <el-input v-model="opDialog.newName" placeholder="请输入新名称" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="opDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="opDialog.submitting" @click="submitMoveOrCopy">
          {{ opDialog.mode === "move" ? "移动到此处" : "复制到此处" }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="profileDialog.visible" title="个人设置" width="460px">
      <div class="profile-meta">
        <div><strong>用户名：</strong>{{ user.username }}</div>
        <div><strong>账号角色：</strong>{{ user.role === "ADMIN" ? "管理员" : "普通用户" }}</div>
        <div>
          <strong>空间配额：</strong>
          已用 {{ formatBytes(user.usedBytes) }} / 预留 {{ formatBytes(user.reservedBytes) }} / 总额
          {{ formatBytes(user.quotaBytes) }}
        </div>
      </div>
      <el-divider>修改登录密码</el-divider>
      <el-form label-position="top" @submit.prevent="submitPassword">
        <el-form-item label="当前密码">
          <el-input v-model="profileDialog.oldPassword" type="password" show-password />
        </el-form-item>
        <el-form-item label="新密码">
          <el-input v-model="profileDialog.newPassword" type="password" show-password />
        </el-form-item>
        <el-form-item label="确认新密码">
          <el-input v-model="profileDialog.confirmPassword" type="password" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="profileDialog.visible = false">关闭</el-button>
        <el-button type="primary" :loading="profileDialog.submitting" @click="submitPassword">
          更新密码
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
:global(body) {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  background: #f3f7fc;
  color: #1e293b;
}

.boot-screen,
.auth-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 20% 20%, #1d3a6d 0%, #0d1c36 70%);
  padding: 24px;
}

.boot-card {
  text-align: center;
  color: #e2e8f0;
}

.boot-title {
  margin-top: 12px;
  font-size: 20px;
  font-weight: 600;
}

.boot-sub {
  margin-top: 6px;
  font-size: 13px;
  color: #94a3b8;
}

.auth-card {
  width: 100%;
  max-width: 410px;
  background: #ffffff;
  border-radius: 16px;
  padding: 32px;
  box-shadow: 0 24px 60px rgba(7, 17, 38, 0.45);
}

.auth-brand {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 22px;
}

.auth-brand h1 {
  margin: 0;
  font-size: 22px;
  color: #0f1f3d;
}

.auth-brand p {
  margin: 4px 0 0;
  font-size: 13px;
  color: #64748b;
}

.auth-tabs {
  margin-bottom: 12px;
}

.auth-submit {
  width: 100%;
  margin-top: 6px;
}

.brand-badge {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  color: #fff;
  font-weight: 700;
  font-size: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  letter-spacing: 0.5px;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}

.brand-badge.lg {
  width: 46px;
  height: 46px;
  font-size: 18px;
}

.app-shell {
  display: flex;
  min-height: 100vh;
  background: #f3f7fc;
}

.sidebar {
  width: 236px;
  flex-shrink: 0;
  background: linear-gradient(180deg, #0d1d3a 0%, #13284f 100%);
  color: #cbd5e1;
  display: flex;
  flex-direction: column;
  padding: 20px 14px;
  box-shadow: 4px 0 20px rgba(10, 22, 46, 0.14);
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 8px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.brand-name {
  font-size: 17px;
  font-weight: 700;
  color: #ffffff;
}

.brand-sub {
  font-size: 12px;
  color: #8ba3c7;
  margin-top: 2px;
}

.side-nav {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.nav-item {
  border: none;
  background: transparent;
  color: #cbd5e1;
  text-align: left;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  transition: all 0.18s ease;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

.nav-item.active {
  background: linear-gradient(90deg, #2563eb, #1d4ed8);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}

.nav-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.45);
}

.nav-item.active .nav-dot {
  background: #ffffff;
}

.sidebar-footer {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.quota-box {
  background: rgba(255, 255, 255, 0.06);
  border-radius: 10px;
  padding: 12px;
}

.quota-head,
.quota-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #cbd5e1;
}

.quota-head {
  margin-bottom: 8px;
  font-weight: 500;
}

.quota-meta {
  margin-top: 8px;
  color: #94a3b8;
}

.quota-reserved {
  margin-top: 4px;
  font-size: 11px;
  color: #7dd3fc;
}

.user-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
}

.user-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #2563eb;
  color: #fff;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 13px;
  font-weight: 600;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-role {
  font-size: 11px;
  color: #8ba3c7;
}

.side-link {
  color: #93c5fd !important;
}

.workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  height: 64px;
  background: #ffffff;
  border-bottom: 1px solid #e2eaf5;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #0f1f3d;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-box {
  width: 280px;
}

.main-body {
  padding: 20px 24px;
  flex: 1;
}

.panel {
  background: #ffffff;
  border: 1px solid #e2eaf5;
  border-radius: 14px;
  padding: 18px 20px;
  box-shadow: 0 4px 16px rgba(15, 31, 61, 0.04);
}

.panel-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.crumb-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.crumb-link {
  color: #2563eb;
  cursor: pointer;
  font-weight: 500;
}

.crumb-link.current {
  color: #0f1f3d;
  font-weight: 600;
}

.search-tag {
  font-size: 14px;
  font-weight: 600;
  color: #0f1f3d;
}

.bar-actions {
  display: flex;
  gap: 8px;
}

.file-table {
  width: 100%;
}

.name-cell {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.name-cell:hover .item-name {
  color: #2563eb;
}

.item-ico {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.item-ico.folder {
  color: #f59e0b;
}

.item-ico.file {
  color: #3b82f6;
}

.item-name {
  font-weight: 500;
  color: #1e293b;
}

.trash-tip {
  font-size: 13px;
  color: #64748b;
}

.picker-crumbs {
  margin-bottom: 12px;
  padding: 8px 10px;
  background: #f4f8ff;
  border-radius: 8px;
}

.picker-list {
  border: 1px solid #e2eaf5;
  border-radius: 8px;
  max-height: 240px;
  overflow-y: auto;
}

.picker-item {
  display: flex;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid #f1f5f9;
  cursor: pointer;
  font-size: 14px;
}

.picker-item:last-child {
  border-bottom: none;
}

.picker-item:hover {
  background: #eff6ff;
}

.picker-enter {
  font-size: 12px;
  color: #2563eb;
}

.picker-empty {
  padding: 28px 16px;
  text-align: center;
  font-size: 13px;
  color: #94a3b8;
}

.copy-name-form {
  margin-top: 14px;
}

.profile-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  background: #f4f8ff;
  padding: 12px 14px;
  border-radius: 8px;
  color: #1e293b;
}
</style>