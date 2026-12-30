<!-- 顶部栏组件：页面标题、上传目标提示、搜索框、个人设置与退出按钮。 -->
<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  title: string;
  showUploadTarget: boolean;
  uploadTargetLabel: string;
  searchQuery: string;
}>();

const emit = defineEmits<{
  (e: "update:searchQuery", value: string): void;
  (e: "search"): void;
  (e: "clear-search"): void;
  (e: "profile"): void;
  (e: "logout"): void;
}>();

const search = computed({
  get: () => props.searchQuery,
  set: (v: string) => emit("update:searchQuery", v),
});
</script>

<template>
  <header class="topbar">
    <div class="topbar-left">
      <h2 class="page-title">{{ title }}</h2>
      <el-tag v-if="showUploadTarget" size="small" effect="plain">
        上传目标：{{ uploadTargetLabel }}
      </el-tag>
    </div>

    <div class="topbar-right">
      <div class="search-box">
        <el-input
          v-model="search"
          placeholder="搜索我的文件..."
          clearable
          @keyup.enter="emit('search')"
          @clear="emit('clear-search')"
        >
          <template #append>
            <el-button @click="emit('search')">搜索</el-button>
          </template>
        </el-input>
      </div>
      <el-button @click="emit('profile')">个人设置</el-button>
      <el-button text @click="emit('logout')">退出</el-button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  min-height: 76px;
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
  font-size: 22px;
  font-weight: 600;
  color: #0f1f3d;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-box {
  width: clamp(160px, 24vw, 330px);
}
.topbar-left { min-width: 0; }
.page-title { flex-shrink: 0; }
.topbar-left .el-tag { overflow: hidden; text-overflow: ellipsis; }
@media(max-width: 820px) {
  .topbar { display: grid; grid-template-columns: minmax(0,1fr) auto auto; padding: 14px; gap: 10px; }
  .topbar-right { display: contents; }
  .page-title { font-size: 18px; }
  .search-box { width: 100%; grid-row: 2; grid-column: 1 / -1; }
  .topbar-right .el-button { margin: 0; }
  .topbar-left { flex-wrap: wrap; gap: 4px; }
}
</style>
