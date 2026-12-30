<!-- 分享协作页面：包含收到的分享、发出的分享、链接解析三个标签页，以及创建分享、链接结果、转存三个弹窗。 -->
<script setup lang="ts">
import { toRef } from "vue";
import type { LinkInfo } from "../utils/share";
import type { FileItem } from "../types";
import { useShares } from "../composables/useShares";
import ReceivedShares from "../components/sharing/ReceivedShares.vue";
import SentShares from "../components/sharing/SentShares.vue";
import ResolveShare from "../components/sharing/ResolveShare.vue";
import CreateShareDialog from "../components/sharing/CreateShareDialog.vue";
import LinkResultDialog from "../components/sharing/LinkResultDialog.vue";
import SaveShareDialog from "../components/sharing/SaveShareDialog.vue";

const props = defineProps<{ parentId: string; files: FileItem[]; links: Map<string, LinkInfo>; token: string }>();
const emit = defineEmits<{ (e: "refresh" | "clear-link"): void }>();

const {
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
} = useShares({
  links: props.links,
  token: toRef(props, "token"),
  clearLink: () => emit("clear-link"),
  parentId: toRef(props, "parentId"),
  files: toRef(props, "files"),
  onRefresh: () => emit("refresh"),
});
</script>

<template>
  <div class="sharing-panel">
    <div class="sharing-header">
      <el-tabs v-model="activeTab" class="sharing-tabs">
        <el-tab-pane label="收到的分享" name="received" />
        <el-tab-pane label="发出的分享" name="sent" />
        <el-tab-pane label="提取分享" name="resolve" />
      </el-tabs>
      <div class="sharing-actions">
        <el-button v-if="activeTab !== 'resolve'" @click="refreshCurrent" :loading="loading">刷新</el-button>
        <el-button type="primary" @click="openCreateDialog()">创建分享</el-button>
      </div>
    </div>

    <ReceivedShares
      v-if="activeTab === 'received'"
      :list="receivedList"
      :loading="loading"
      :page="receivedPage"
      :total="receivedTotal"
      :page-size="pageSize"
      @page-change="loadReceived"
      @download="downloadShare"
      @save="openSaveDialog"
    />

    <SentShares
      v-else-if="activeTab === 'sent'"
      :list="sentList"
      :loading="loading"
      :page="sentPage"
      :total="sentTotal"
      :page-size="pageSize"
      @page-change="loadSent"
      :links="links"
      @copy="copyLinkInfo"
      @recreate="openCreateDialog"
      @revoke="revokeShareRow"
    />

    <ResolveShare
      v-else
      :form="resolveForm"
      :resolving="resolving"
      :resolved-share="resolvedShare"
      @resolve="handleResolve"
      @reset="resetResolve"
      @download="downloadShare"
      @save="openSaveDialog"
    />

    <CreateShareDialog
      v-model="createVisible"
      :form="createForm"
      :shareable-files="shareableFiles"
      :creating="creating"
      @submit="submitCreate"
      @set-expire-days="setExpireDays"
    />

    <LinkResultDialog
      v-model="linkResultVisible"
      :created-link="createdLink"
      @copy="copyLinkInfo"
    />

    <SaveShareDialog
      v-model="saveVisible"
      :form="saveForm"
      :saving="saving"
      @submit="submitSave"
    />
  </div>
</template>

<style scoped>
.sharing-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sharing-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.sharing-tabs {
  flex: 1;
  min-width: min(100%, 290px);
}
.sharing-tabs :deep(.el-tabs__header) {
  margin: 0;
}
.sharing-actions {
  display: flex;
  gap: 8px;
}
@media(max-width: 600px) {
  .sharing-tabs { flex-basis: 100%; }
  .sharing-tabs :deep(.el-tabs__item) { padding: 0 10px; font-size: 13px; }
  .sharing-actions { width: 100%; justify-content: flex-end; }
  .sharing-actions .el-button { margin: 0; }
}
</style>
