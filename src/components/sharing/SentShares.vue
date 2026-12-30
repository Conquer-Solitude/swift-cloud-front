<!-- 发出的分享列表：表格展示与分页，支持撤销操作。 -->
<script setup lang="ts">
import type { ShareItem } from "../../types";
import { formatShareTime, getShareId, localLink, type LinkInfo } from "../../utils/share";

defineProps<{
  links: Map<string, LinkInfo>;
  list: ShareItem[];
  loading: boolean;
  page: number;
  total: number;
  pageSize: number;
}>();

const emit = defineEmits<{
  (e: "page-change", page: number): void;
  (e: "copy", link: LinkInfo): void;
  (e: "recreate", id: string): void;
  (e: "revoke", row: ShareItem): void;
}>();
</script>

<template>
  <div v-loading="loading" class="share-list">
    <p v-if="list.some(item => links.has(getShareId(item)) && localLink(links.get(getShareId(item))!.url))" class="local-warning">localhost 链接仅本机可用，跨设备请配置可访问的前端站点。</p>
    <table>
      <thead><tr><th>文件名称</th><th>链接或接收成员</th><th>有效期至</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-for="row in list" :key="getShareId(row)">
          <td><strong>{{ row.name }}</strong></td>
          <td>
            <span v-if="row.mode === 'MEMBER'">{{ row.recipientName }}</span>
            <a v-else-if="links.has(getShareId(row))" class="share-link" :href="links.get(getShareId(row))!.url" target="_blank" rel="noopener noreferrer">{{ links.get(getShareId(row))!.url }}</a>
            <span v-else class="hint">凭证未保留，原链接仍有效</span>
          </td>
          <td>{{ formatShareTime(row.expiresAt) }}</td>
          <td>
            <el-button v-if="links.has(getShareId(row))" link type="primary" @click="emit('copy', links.get(getShareId(row))!)">复制链接和提取码</el-button>
            <el-button v-else-if="row.mode === 'LINK'" link type="primary" @click="emit('recreate', row.fileId!)">创建新链接</el-button>
            <el-button link type="danger" @click="emit('revoke', row)">撤销</el-button>
          </td>
        </tr>
      </tbody>
    </table>
    <el-empty v-if="!loading && !list.length" :image-size="90" description="还没有发出的分享" />
    <el-pagination v-if="total > pageSize" :current-page="page" :page-size="pageSize" :total="total" layout="prev, pager, next" :pager-count="5" @current-change="(p: number) => emit('page-change', p)" />
  </div>
</template>
