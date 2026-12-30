<!-- 应用根组件（布局壳）：组合认证、文件浏览、文件操作三个 composable，按登录状态切换 启动页/登录页/工作台，并挂载各视图与全局弹窗。 -->
<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch, reactive } from "vue";
import { ElMessage } from "element-plus";
import { parseShareToken, type LinkInfo } from "./utils/share";
import AppSidebar from "./components/AppSidebar.vue";
import AppTopbar from "./components/AppTopbar.vue";
import BootScreen from "./components/BootScreen.vue";
import FolderDialog from "./components/FolderDialog.vue";
import MoveCopyDialog from "./components/MoveCopyDialog.vue";
import ProfileDialog from "./components/ProfileDialog.vue";
import FilePreviewDialog from "./components/FilePreviewDialog.vue";
import AdminView from "./views/AdminView.vue";
import AuthView from "./views/AuthView.vue";
import FilesView from "./views/FilesView.vue";
import SharingView from "./views/SharingView.vue";
import TransferView from "./views/TransferView.vue";
import TrashView from "./views/TrashView.vue";
import { useAuth } from "./composables/useAuth";
import { useFileBrowser } from "./composables/useFileBrowser";
import { useFileOperations } from "./composables/useFileOperations";
import { useFilePreview } from "./composables/useFilePreview";

const {
  authChecked,
  user,
  authTab,
  authLoading,
  authForm,
  loadMe,
  submitAuth,
  requestLogout,
} = useAuth();

const {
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
} = useFileBrowser({ user, loadMe });

const {
  folderDialog,
  opDialog,
  profileDialog,
  openNewFolder,
  submitNewFolder,
  downloadFile,
  renameItem,
  openMoveOrCopy,
  enterPickerFolder,
  jumpPickerCrumb,
  submitMoveOrCopy,
  deleteItem,
  restoreTrash,
  purgeTrash,
  openProfile,
  submitPassword,
} = useFileOperations({ currentParentId, loadFiles, refreshAll });

const { preview, openPreview, closePreview, images, imageIndex, changeImage } = useFilePreview(files);

// 已用 + 传输预留 占配额百分比（0~100），用于侧边栏进度条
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

const links = reactive(new Map<string, LinkInfo>());
const pendingToken = ref("");
function readLink() {
  const url = new URL(location.href);
  pendingToken.value = parseShareToken(url.href);
  if (url.searchParams.has("token") || url.searchParams.has("code") || url.hash.includes("code=")) {
    url.searchParams.delete("token");
    url.searchParams.delete("code");
    url.hash = pendingToken.value ? `token=${pendingToken.value}` : "";
    history.replaceState(null, "", url);
  }
  if (pendingToken.value && user.value) switchNav("sharing");
}
function clearLink() {
  pendingToken.value = "";
  history.replaceState(null, "", location.pathname + location.search);
}
watch(activeNav, (key) => {
  if (key !== "sharing" && pendingToken.value && user.value) clearLink();
});
function clearWorkspace() {
  links.clear();
  closePreview();
  folderDialog.visible = opDialog.visible = profileDialog.visible = false;
  profileDialog.oldPassword = profileDialog.newPassword = profileDialog.confirmPassword = "";
  clearContent();
  resetBrowser();
}
function sessionChanged() {
  user.value = null;
  authTab.value = "login";
  authForm.username = "";
  clearWorkspace();
  ElMessage.warning("会话已变更，请重新登录后再试");
}
readLink();
window.addEventListener("hashchange", readLink);
window.addEventListener("swiftcloud-session-changed", sessionChanged);
onBeforeUnmount(() => {
  window.removeEventListener("hashchange", readLink);
  window.removeEventListener("swiftcloud-session-changed", sessionChanged);
});

async function handleAuthSubmit() {
  const ok = await submitAuth();
  if (!ok) return;
  resetBrowser();
  if (pendingToken.value) switchNav("sharing");
  await loadFiles();
}

async function handleLogout() {
  try { await requestLogout(); } catch { return; }
  clearLink();
  clearWorkspace();
}

onMounted(async () => {
  const ok = await loadMe();
  if (ok) {
    if (pendingToken.value) switchNav("sharing");
    await loadFiles();
  }
});
</script>

<template>
  <BootScreen v-if="!authChecked" />

  <AuthView
    v-else-if="!user"
    v-model:tab="authTab"
    :form="authForm"
    :extracting="!!pendingToken" @cancel-link="clearLink"
    :loading="authLoading"
    @submit="handleAuthSubmit"
  />

  <div v-else class="app-shell">
    <AppSidebar
      :user="user"
      :active-nav="activeNav"
      :quota-percent="quotaPercent"
      :quota-color="quotaColor"
      @switch="switchNav"
      @profile="openProfile"
    />

    <div class="workspace">
      <AppTopbar
        :title="navTitle"
        :show-upload-target="activeNav === 'transfer'"
        :upload-target-label="currentFolderLabel"
        v-model:search-query="searchQuery"
        @search="runSearch"
        @clear-search="clearSearch"
        @profile="openProfile"
        @logout="handleLogout"
      />

      <main class="main-body">
        <FilesView
          v-show="activeNav === 'files'"
          :files="files"
          :loading="filesLoading"
          :breadcrumbs="breadcrumbs"
          :active-search="activeSearch"
          @open-folder="openFolder"
          @download="downloadFile"
          @preview="openPreview"
          @jump-breadcrumb="jumpBreadcrumb"
          @clear-search="clearSearch"
          @upload="switchNav('transfer')"
          @new-folder="openNewFolder"
          @refresh="loadFiles"
          @rename="renameItem"
          @move="(row) => openMoveOrCopy(row, 'move')"
          @copy="(row) => openMoveOrCopy(row, 'copy')"
          @delete="deleteItem"
        />

        <section v-show="activeNav === 'transfer'" class="panel">
          <TransferView :parent-id="currentParentId" @refresh="refreshAll" />
        </section>

        <section v-if="activeNav === 'sharing'" class="panel">
          <SharingView :links="links" :token="pendingToken" @clear-link="clearLink" :parent-id="currentParentId" :files="files" @refresh="refreshAll" />
        </section>

        <TrashView
          v-show="activeNav === 'trash'"
          :trash="trash"
          :loading="trashLoading"
          @refresh="loadTrash"
          @restore="restoreTrash"
          @purge="purgeTrash"
        />

        <section v-if="user.role === 'ADMIN' && activeNav === 'admin'" class="panel">
          <AdminView :parent-id="currentParentId" @refresh="refreshAll" />
        </section>
      </main>
    </div>

    <FolderDialog
      v-model="folderDialog.visible"
      v-model:name="folderDialog.name"
      :submitting="folderDialog.submitting"
      :location-label="currentFolderLabel"
      @submit="submitNewFolder"
    />

    <MoveCopyDialog
      v-model="opDialog.visible"
      v-model:new-name="opDialog.newName"
      :mode="opDialog.mode"
      :dest-crumbs="opDialog.destCrumbs"
      :folders="opDialog.folders"
      :loading="opDialog.loading"
      :submitting="opDialog.submitting"
      @enter="enterPickerFolder"
      @jump="jumpPickerCrumb"
      @submit="submitMoveOrCopy"
    />

    <ProfileDialog
      v-model="profileDialog.visible"
      :user="user"
      :form="profileDialog"
      @bound="loadMe(true)"
      @submit="submitPassword"
    />

    <FilePreviewDialog
      :preview="preview"
      :image-index="imageIndex"
      :image-count="images.length"
      @change-image="changeImage"
      @close="closePreview"
      @download="downloadFile"
    />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
  background: var(--canvas);
}

.workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.main-body {
  min-width: 0;
  padding: clamp(12px, 2.5vw, 36px);
  flex: 1;
}

.panel {
  background: #ffffff;
  border: 1px solid #e2eaf5;
  border-radius: 14px;
  padding: clamp(12px, 2vw, 28px);
  min-width: 0;
  box-shadow: 0 4px 16px rgba(15, 31, 61, 0.04);
}
@media(max-width: 820px) {
  .app-shell { flex-direction: column; }
}
</style>
