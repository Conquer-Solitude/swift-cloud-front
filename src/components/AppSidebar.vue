<!-- 侧边栏组件：品牌区、功能导航（按角色显示管理后台）、存储配额进度与当前用户卡片。 -->
<script setup lang="ts">
import { Folder, Upload, Share, Delete, Setting } from "@element-plus/icons-vue";
import type { NavKey, UserProfile } from "../types";
import { formatBytes } from "../utils/format";

defineProps<{
  user: UserProfile;
  activeNav: NavKey;
  quotaPercent: number;
  quotaColor: string;
}>();

const emit = defineEmits<{
  (e: "switch", key: NavKey): void;
  (e: "profile"): void;
}>();
</script>

<template>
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
        @click="emit('switch', 'files')"
      >
        <el-icon size="18"><Folder /></el-icon>全部文件
      </button>
      <button
        class="nav-item"
        :class="{ active: activeNav === 'transfer' }"
        @click="emit('switch', 'transfer')"
      >
        <el-icon size="18"><Upload /></el-icon>传输中心
      </button>
      <button
        class="nav-item"
        :class="{ active: activeNav === 'sharing' }"
        @click="emit('switch', 'sharing')"
      >
        <el-icon size="18"><Share /></el-icon>分享协作
      </button>
      <button
        class="nav-item"
        :class="{ active: activeNav === 'trash' }"
        @click="emit('switch', 'trash')"
      >
        <el-icon size="18"><Delete /></el-icon>回收站
      </button>
      <button
        v-if="user.role === 'ADMIN'"
        class="nav-item"
        :class="{ active: activeNav === 'admin' }"
        @click="emit('switch', 'admin')"
      >
        <el-icon size="18"><Setting /></el-icon>管理后台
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
        <el-button link class="side-link" @click="emit('profile')">设置</el-button>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  width: 236px;
  flex-shrink: 0;
  background: #12384b;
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
  color: #a1c3d0;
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
  background: #127e7b;
  color: #ffffff;
  font-weight: 650;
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
  background: #0e817a;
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
  color: #a1c3d0;
}

.side-link {
  color: #93c5fd !important;
}
@media(max-width: 820px) {
  .sidebar { width: 100%; padding: 12px 14px 10px; gap: 10px; }
  .sidebar-brand { padding: 0; border: 0; }
  .brand-badge { width: 30px; height: 30px; font-size: 12px; }
  .brand-sub, .sidebar-footer { display: none; }
  .side-nav { margin: 0; flex-direction: row; gap: 4px; overflow: auto; }
  .nav-item { flex: 1 0 auto; padding: 9px 6px; justify-content: center; font-size: 13px; }
  .nav-item .el-icon { display: none; }
}
</style>
