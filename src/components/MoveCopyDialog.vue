<!-- 移动/复制目标目录选择弹窗：面包屑导航、子文件夹列表与副本名称输入。 -->
<script setup lang="ts">
import type { Breadcrumb, FileItem } from "../types";

const visible = defineModel<boolean>({ required: true });
const newName = defineModel<string>("newName", { required: true });

defineProps<{
  mode: "move" | "copy";
  destCrumbs: Breadcrumb[];
  folders: FileItem[];
  loading: boolean;
  submitting: boolean;
}>();

const emit = defineEmits<{
  (e: "enter", folder: FileItem): void;
  (e: "jump", idx: number): void;
  (e: "submit"): void;
}>();
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="mode === 'move' ? '移动到目录' : '复制到目录'"
    width="500px"
  >
    <div class="picker-crumbs">
      <el-breadcrumb separator="/">
        <el-breadcrumb-item v-for="(c, idx) in destCrumbs" :key="c.id">
          <a class="crumb-link" @click.prevent="emit('jump', idx)">{{ c.name }}</a>
        </el-breadcrumb-item>
      </el-breadcrumb>
    </div>
    <div class="picker-list" v-loading="loading">
      <div
        v-for="f in folders"
        :key="f.id"
        class="picker-item"
        @click="emit('enter', f)"
      >
        <span>📁 {{ f.name }}</span>
        <span class="picker-enter">进入 →</span>
      </div>
      <div v-if="!loading && folders.length === 0" class="picker-empty">
        当前目录下无子文件夹，可直接选择此处
      </div>
    </div>
    <el-form v-if="mode === 'copy'" label-position="top" class="copy-name-form">
      <el-form-item label="副本名称">
        <el-input v-model="newName" placeholder="请输入新名称" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="emit('submit')">
        {{ mode === "move" ? "移动到此处" : "复制到此处" }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.picker-crumbs {
  margin-bottom: 12px;
  padding: 8px 10px;
  background: #f4f8ff;
  border-radius: 8px;
}

.crumb-link {
  color: #2563eb;
  cursor: pointer;
  font-weight: 500;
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
</style>
