<!-- 文件列表页面：面包屑/搜索提示、上传/新建文件夹/刷新按钮，以及文件表格（打开文件夹、下载、重命名、移动、复制、删除）。 -->
<script setup lang="ts">
import type { Breadcrumb, FileItem } from "../types";
import { formatBytes, formatTime } from "../utils/format";

defineProps<{
  files: FileItem[];
  loading: boolean;
  breadcrumbs: Breadcrumb[];
  activeSearch: string;
}>();

const emit = defineEmits<{
  (e: "open-folder", row: FileItem): void;
  (e: "download", row: FileItem): void;
  (e: "preview", row: FileItem): void;
  (e: "jump-breadcrumb", idx: number): void;
  (e: "clear-search"): void;
  (e: "upload"): void;
  (e: "new-folder"): void;
  (e: "refresh"): void;
  (e: "rename", row: FileItem): void;
  (e: "move", row: FileItem): void;
  (e: "copy", row: FileItem): void;
  (e: "delete", row: FileItem): void;
}>();
</script>

<template>
  <section class="panel">
    <div class="panel-bar">
      <div class="crumb-wrap">
        <template v-if="activeSearch">
          <span class="search-tag">搜索：“{{ activeSearch }}”</span>
          <el-button link type="primary" @click="emit('clear-search')">返回当前目录</el-button>
        </template>
        <el-breadcrumb v-else separator="/">
          <el-breadcrumb-item v-for="(c, idx) in breadcrumbs" :key="c.id">
            <a
              class="crumb-link"
              :class="{ current: idx === breadcrumbs.length - 1 }"
              @click.prevent="emit('jump-breadcrumb', idx)"
            >
              {{ c.name }}
            </a>
          </el-breadcrumb-item>
        </el-breadcrumb>
      </div>

      <div class="bar-actions">
        <el-button type="primary" @click="emit('upload')">上传文件</el-button>
        <el-button @click="emit('new-folder')">新建文件夹</el-button>
        <el-button @click="emit('refresh')">刷新</el-button>
      </div>
    </div>

    <el-table
      :data="files"
      v-loading="loading"
      class="file-table"
      empty-text="当前目录暂无内容"
    >
      <el-table-column label="名称" min-width="260">
        <template #default="{ row }">
          <div
            class="name-cell clickable"
            @click="row.kind === 'FOLDER' ? emit('open-folder', row) : emit('preview', row)"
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
            <el-tag
              v-if="row.kind === 'FILE' && row.reviewStatus === 'BLOCKED'"
              size="small"
              type="danger"
              effect="plain"
            >已拦截</el-tag>
            <el-tag
              v-else-if="row.kind === 'FILE' && row.reviewStatus === 'APPROVED'"
              size="small"
              type="success"
              effect="plain"
            >已通过</el-tag>
            <el-tag
              v-else-if="row.kind === 'FILE' && row.reviewStatus === 'PENDING'"
              size="small"
              type="warning"
              effect="plain"
            >待审核</el-tag>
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

      <el-table-column label="操作" width="295">
        <template #default="{ row }">
          <el-button
            v-if="row.kind === 'FILE'"
            link
            type="primary"
            @click="emit('preview', row)"
          >
            预览
          </el-button>
          <el-button
            v-if="row.kind === 'FILE'"
            link
            type="primary"
            @click="emit('download', row)"
          >
            下载
          </el-button>
          <el-button v-else link type="primary" @click="emit('open-folder', row)">打开</el-button>
          <el-button link type="primary" @click="emit('rename', row)">重命名</el-button>
          <el-button link type="primary" @click="emit('move', row)">移动</el-button>
          <el-button link type="primary" @click="emit('copy', row)">复制</el-button>
          <el-button link type="danger" @click="emit('delete', row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </section>
</template>

<style scoped>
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
  display: flex;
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
.item-name, .crumb-wrap { min-width: 0; overflow-wrap: anywhere; }
.bar-actions { flex-wrap: wrap; }
.bar-actions .el-button { margin: 0; }
@media(max-width: 600px) {
  .bar-actions .el-button { padding: 8px 10px; }
  .file-table :deep(.el-table__header-wrapper), .file-table :deep(colgroup) { display: none; }
  .file-table :deep(.el-table__body) { width: 100% !important; }
  .file-table :deep(.el-table__row) { display: flex; flex-wrap: wrap; border-top: 1px solid var(--line); padding: 8px 0; }
  .file-table :deep(td.el-table__cell) { border: 0; padding: 4px 0; font-size: 12px; }
  .file-table :deep(td:first-child), .file-table :deep(td:last-child) { width: 100%; font-size: 14px; }
  .file-table :deep(.cell) { padding: 0 4px; }
  .file-table :deep(.el-button) { margin: 0 6px 0 0; }
}
</style>
