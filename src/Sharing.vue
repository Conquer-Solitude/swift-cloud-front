<template>
  <div class="sharing-panel">
    <div class="sharing-header">
      <el-tabs v-model="activeTab" class="sharing-tabs" @tab-change="onTabChange">
        <el-tab-pane label="收到的分享" name="received" />
        <el-tab-pane label="发出的分享" name="sent" />
        <el-tab-pane label="链接解析" name="resolve" />
      </el-tabs>
      <div class="sharing-actions">
        <el-button @click="refreshCurrent" :loading="loading">刷新</el-button>
        <el-button type="primary" @click="openCreateDialog">创建分享</el-button>
      </div>
    </div>

    <div v-if="activeTab === 'received'">
      <el-table :data="receivedList" v-loading="loading" stripe border style="width: 100%">
        <el-table-column prop="name" label="文件名称" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.name || row.fileName || row.fileId || '-' }}</template>
        </el-table-column>
        <el-table-column prop="mode" label="方式" width="100">
          <template #default="{ row }">
            <el-tag :type="row.mode === 'MEMBER' ? 'success' : 'primary'" size="small">
              {{ row.mode === 'MEMBER' ? '成员' : '链接' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="size" label="大小" width="110">
          <template #default="{ row }">{{ formatSize(row.size) }}</template>
        </el-table-column>
        <el-table-column prop="expiresAt" label="过期时间" width="180">
          <template #default="{ row }">{{ formatTime(row.expiresAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="downloadShare(getShareId(row), row.name)">下载</el-button>
            <el-button link type="success" @click="openSaveDialog(row)">转存</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination
          v-model:current-page="receivedPage"
          :page-size="pageSize"
          :total="receivedTotal"
          layout="total, prev, pager, next"
          @current-change="loadReceived"
        />
      </div>
    </div>

    <div v-else-if="activeTab === 'sent'">
      <el-table :data="sentList" v-loading="loading" stripe border style="width: 100%">
        <el-table-column prop="name" label="文件名称" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.name || row.fileName || row.fileId || '-' }}</template>
        </el-table-column>
        <el-table-column prop="mode" label="方式" width="100">
          <template #default="{ row }">
            <el-tag :type="row.mode === 'MEMBER' ? 'success' : 'primary'" size="small">
              {{ row.mode === 'MEMBER' ? '成员' : '链接' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="recipientId" label="接收者" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.recipientName || row.recipientId || '-' }}</template>
        </el-table-column>
        <el-table-column prop="expiresAt" label="过期时间" width="180">
          <template #default="{ row }">{{ formatTime(row.expiresAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="danger" @click="revokeShare(row)">撤销</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination
          v-model:current-page="sentPage"
          :page-size="pageSize"
          :total="sentTotal"
          layout="total, prev, pager, next"
          @current-change="loadSent"
        />
      </div>
    </div>

    <div v-else class="resolve-box">
      <el-form :model="resolveForm" label-width="90px" style="max-width: 520px" @submit.prevent="handleResolve">
        <el-form-item label="分享令牌">
          <el-input v-model="resolveForm.token" placeholder="请输入分享链接中的 token" clearable />
        </el-form-item>
        <el-form-item label="提取码">
          <el-input v-model="resolveForm.code" placeholder="请输入提取码" clearable @keyup.enter="handleResolve" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="resolving" @click="handleResolve">解析并授权</el-button>
          <el-button @click="resetResolve">清空</el-button>
        </el-form-item>
      </el-form>

      <el-card v-if="resolvedShare" class="resolved-card" shadow="never">
        <template #header>
          <div class="resolved-header">
            <span>解析结果</span>
            <div>
              <el-button type="primary" size="small" @click="downloadShare(getShareId(resolvedShare), resolvedShare.name)">
                下载文件
              </el-button>
              <el-button type="success" size="small" @click="openSaveDialog(resolvedShare)">
                转存到当前目录
              </el-button>
            </div>
          </div>
        </template>
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="分享ID">{{ getShareId(resolvedShare) }}</el-descriptions-item>
          <el-descriptions-item label="文件名">{{ resolvedShare.name || resolvedShare.fileName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="大小">{{ formatSize(resolvedShare.size) }}</el-descriptions-item>
          <el-descriptions-item label="过期时间">{{ formatTime(resolvedShare.expiresAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>
    </div>

    <el-dialog v-model="createVisible" title="创建分享" width="500px" destroy-on-close>
      <el-form :model="createForm" label-width="90px">
        <el-form-item label="选择文件" required>
          <el-select
            v-model="createForm.fileId"
            placeholder="请选择当前目录文件或输入文件ID"
            filterable
            allow-create
            default-first-option
            style="width: 100%"
          >
            <el-option
              v-for="item in shareableFiles"
              :key="item.id"
              :label="`${item.name} (${formatSize(item.size)})`"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="分享模式" required>
          <el-radio-group v-model="createForm.mode">
            <el-radio value="LINK">链接分享 (LINK)</el-radio>
            <el-radio value="MEMBER">成员分享 (MEMBER)</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="createForm.mode === 'MEMBER'" label="接收者ID" required>
          <el-input v-model="createForm.recipientId" placeholder="请输入对方用户ID" clearable />
        </el-form-item>
        <el-form-item label="过期时间" required>
          <el-date-picker
            v-model="createForm.expiresAt"
            type="datetime"
            placeholder="选择过期时间"
            style="width: 100%"
            :disabled-date="disablePastDate"
          />
          <div class="quick-expire">
            <el-button size="small" text type="primary" @click="setExpireDays(1)">1天后</el-button>
            <el-button size="small" text type="primary" @click="setExpireDays(7)">7天后</el-button>
            <el-button size="small" text type="primary" @click="setExpireDays(30)">30天后</el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">确认创建</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="linkResultVisible" title="链接分享已创建（仅展示一次）" width="520px">
      <el-alert
        title="请立即保存令牌与提取码，关闭后将无法再次查看提取码。"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 14px"
      />
      <el-descriptions v-if="createdLink" :column="1" border size="small">
        <el-descriptions-item label="分享令牌 (token)">{{ createdLink.token || '-' }}</el-descriptions-item>
        <el-descriptions-item label="提取码 (code)">{{ createdLink.code || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分享链接">{{ shareUrlText }}</el-descriptions-item>
        <el-descriptions-item label="过期时间">{{ formatTime(createdLink.expiresAt) }}</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button type="primary" @click="copyLinkInfo">复制令牌与提取码</el-button>
        <el-button @click="linkResultVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="saveVisible" title="转存文件到网盘" width="460px" destroy-on-close>
      <el-form :model="saveForm" label-width="90px">
        <el-form-item label="目标目录ID" required>
          <el-input v-model="saveForm.parentId" placeholder="默认当前目录 (root)" />
        </el-form-item>
        <el-form-item label="保存名称" required>
          <el-input v-model="saveForm.name" placeholder="请输入保存后的文件名" clearable />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="saveVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitSave">确认转存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { api } from './api';

const props = defineProps<{ parentId: string; files: any[] }>();
const emit = defineEmits<{ (e: 'refresh'): void }>();

const activeTab = ref<'received' | 'sent' | 'resolve'>('received');
const loading = ref(false);
const pageSize = 20;

const receivedList = ref<any[]>([]);
const receivedTotal = ref(0);
const receivedPage = ref(1);

const sentList = ref<any[]>([]);
const sentTotal = ref(0);
const sentPage = ref(1);

const createVisible = ref(false);
const creating = ref(false);
const createForm = reactive<{
  fileId: string;
  mode: 'LINK' | 'MEMBER';
  recipientId: string;
  expiresAt: Date;
}>({
  fileId: '',
  mode: 'LINK',
  recipientId: '',
  expiresAt: new Date(Date.now() + 7 * 86400_000),
});

const linkResultVisible = ref(false);
const createdLink = ref<any>(null);

const resolveForm = reactive({ token: '', code: '' });
const resolving = ref(false);
const resolvedShare = ref<any>(null);

const saveVisible = ref(false);
const saving = ref(false);
const saveForm = reactive({ shareId: '', parentId: 'root', name: '' });

const shareableFiles = computed(() =>
  (props.files || []).filter((f) => !f?.kind || f.kind === 'FILE')
);

const shareUrlText = computed(() => {
  if (!createdLink.value?.token) return '-';
  if (createdLink.value.url || createdLink.value.link) {
    return createdLink.value.url || createdLink.value.link;
  }
  const url = new URL(window.location.href);
  url.searchParams.set('token', createdLink.value.token);
  return url.toString();
});

function getShareId(item: any): string {
  return String(item?.shareId || item?.id || '');
}

function formatTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function formatSize(bytes?: number): string {
  if (typeof bytes !== 'number' || Number.isNaN(bytes)) return '-';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`;
}

function disablePastDate(time: Date): boolean {
  return time.getTime() < Date.now() - 86400_000;
}

function setExpireDays(days: number) {
  createForm.expiresAt = new Date(Date.now() + days * 86400_000);
}

async function loadReceived(page = receivedPage.value) {
  receivedPage.value = page;
  loading.value = true;
  try {
    const res = await api(`/shares?scope=received&page=${page}&pageSize=${pageSize}`);
    receivedList.value = Array.isArray(res) ? res : res?.items || [];
    receivedTotal.value = typeof res?.total === 'number' ? res.total : receivedList.value.length;
  } catch (err: any) {
    ElMessage.error(err?.message || '加载收到的分享失败');
  } finally {
    loading.value = false;
  }
}

async function loadSent(page = sentPage.value) {
  sentPage.value = page;
  loading.value = true;
  try {
    const res = await api(`/shares?scope=sent&page=${page}&pageSize=${pageSize}`);
    sentList.value = Array.isArray(res) ? res : res?.items || [];
    sentTotal.value = typeof res?.total === 'number' ? res.total : sentList.value.length;
  } catch (err: any) {
    ElMessage.error(err?.message || '加载发出的分享失败');
  } finally {
    loading.value = false;
  }
}

function onTabChange(name: string | number) {
  if (name === 'received') loadReceived();
  else if (name === 'sent') loadSent();
}

function refreshCurrent() {
  if (activeTab.value === 'received') loadReceived();
  else if (activeTab.value === 'sent') loadSent();
}

function openCreateDialog() {
  createForm.fileId = shareableFiles.value[0]?.id || '';
  createForm.mode = 'LINK';
  createForm.recipientId = '';
  createForm.expiresAt = new Date(Date.now() + 7 * 86400_000);
  createVisible.value = true;
}

async function submitCreate() {
  const fileId = createForm.fileId.trim();
  if (!fileId) {
    ElMessage.warning('请选择或输入要分享的文件');
    return;
  }
  if (createForm.mode === 'MEMBER' && !createForm.recipientId.trim()) {
    ElMessage.warning('成员分享必须填写接收者ID');
    return;
  }
  if (!createForm.expiresAt || createForm.expiresAt.getTime() <= Date.now()) {
    ElMessage.warning('请选择晚于当前时间的过期时间');
    return;
  }
  const payload: Record<string, any> = {
    fileId,
    mode: createForm.mode,
    expiresAt: createForm.expiresAt.toISOString(),
  };
  if (createForm.mode === 'MEMBER') {
    payload.recipientId = createForm.recipientId.trim();
  }
  creating.value = true;
  try {
    const res = await api('/shares', 'POST', payload);
    createVisible.value = false;
    ElMessage.success('分享创建成功');
    if (createForm.mode === 'LINK' && (res?.token || res?.code)) {
      createdLink.value = { ...res, expiresAt: res.expiresAt || payload.expiresAt };
      linkResultVisible.value = true;
    }
    activeTab.value = 'sent';
    await loadSent(1);
  } catch (err: any) {
    ElMessage.error(err?.message || '创建分享失败');
  } finally {
    creating.value = false;
  }
}

async function copyLinkInfo() {
  if (!createdLink.value) return;
  const text = `分享链接: ${shareUrlText.value}\n令牌: ${createdLink.value.token || ''}\n提取码: ${createdLink.value.code || ''}`;
  try {
    await navigator.clipboard.writeText(text);
    ElMessage.success('已复制到剪贴板');
  } catch {
    ElMessage.warning('复制失败，请手动复制');
  }
}

async function revokeShare(row: any) {
  const id = getShareId(row);
  if (!id) return;
  try {
    await ElMessageBox.confirm(`确认撤销分享「${row.name || id}」吗？`, '撤销确认', {
      type: 'warning',
      confirmButtonText: '确认撤销',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  try {
    await api(`/shares/${encodeURIComponent(id)}`, 'DELETE');
    ElMessage.success('已撤销分享');
    await loadSent();
  } catch (err: any) {
    ElMessage.error(err?.message || '撤销失败');
  }
}

async function handleResolve() {
  const token = resolveForm.token.trim();
  const code = resolveForm.code.trim();
  if (!token || !code) {
    ElMessage.warning('请输入分享令牌和提取码');
    return;
  }
  resolving.value = true;
  try {
    const res = await api('/shares/resolve', 'POST', { token, code });
    resolvedShare.value = res;
    ElMessage.success('解析成功，已获得临时访问授权');
  } catch (err: any) {
    resolvedShare.value = null;
    ElMessage.error(err?.message || '链接解析失败');
  } finally {
    resolving.value = false;
  }
}

function resetResolve() {
  resolveForm.token = '';
  resolveForm.code = '';
  resolvedShare.value = null;
}

function downloadShare(id: string, name?: string) {
  if (!id) return;
  const a = document.createElement('a');
  a.href = `/api/v1/shares/${encodeURIComponent(id)}/content`;
  if (name) a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function openSaveDialog(item: any) {
  saveForm.shareId = getShareId(item);
  saveForm.parentId = props.parentId || 'root';
  saveForm.name = item?.name || item?.fileName || '';
  saveVisible.value = true;
}

async function submitSave() {
  const name = saveForm.name.trim();
  const parentId = saveForm.parentId.trim() || props.parentId || 'root';
  if (!saveForm.shareId || !name) {
    ElMessage.warning('请填写保存后的文件名');
    return;
  }
  saving.value = true;
  try {
    await api(`/shares/${encodeURIComponent(saveForm.shareId)}/save`, 'POST', {
      parentId,
      name,
    });
    saveVisible.value = false;
    ElMessage.success('转存成功');
    emit('refresh');
  } catch (err: any) {
    ElMessage.error(err?.message || '转存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const code = params.get('code');
  if (token) {
    resolveForm.token = token;
    if (code) resolveForm.code = code;
    activeTab.value = 'resolve';
  } else {
    loadReceived();
  }
});
</script>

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
  min-width: 260px;
}
.sharing-tabs :deep(.el-tabs__header) {
  margin: 0;
}
.sharing-actions {
  display: flex;
  gap: 8px;
}
.pager {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}
.resolve-box {
  padding-top: 8px;
}
.resolved-card {
  margin-top: 16px;
  max-width: 640px;
}
.resolved-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.quick-expire {
  margin-top: 6px;
  display: flex;
  gap: 4px;
}
</style>