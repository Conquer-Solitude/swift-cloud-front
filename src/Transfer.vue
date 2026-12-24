<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import { createSHA256 } from "hash-wasm"
import { api, csrf } from "./api"

const props = defineProps<{ parentId: string }>()
const emit = defineEmits<{ (e: "refresh"): void }>()

interface Task {
  id: string
  name: string
  state: string
  size: number
  chunkSize: number
  confirmedBytes: number
  totalChunks: number
  completedChunks: { index: number; sha256: string }[]
}

interface Job {
  task: Task
  ctrl: AbortController
  stage: string
}

const rows = ref<Task[]>([])
const page = ref(1)
const total = ref(0)
const loading = ref(false)
const picker = ref<HTMLInputElement>()
const jobs = reactive(new Map<string, Job>())
const locked = reactive(new Set<string>())
const table = computed(() => [
  ...Array.from(jobs.values(), j => j.task),
  ...rows.value.filter(t => !jobs.has(t.id))
])

const labels: Record<string, string> = {
  UPLOADING: "上传中",
  PAUSED: "已暂停",
  COMPLETED: "已完成",
  CANCELLED: "已取消",
  CANCELED: "已取消",
  EXPIRED: "已过期",
  FAILED: "失败"
}

let selected: Task | undefined
let socket: WebSocket | undefined
let disposed = false
let sequence = 0
const pending = new Map<string, (msg?: any) => void>()
const path = (id: string) => `/transfers/${encodeURIComponent(id)}`

function report(e: any) {
  if (!disposed) ElMessage.error(e?.message || "操作失败")
}

function command(type: string, taskId = "", data: object = {}): Promise<Task> {
  return new Promise((resolve, reject) => {
    if (disposed) throw new Error("页面已关闭")
    if (!socket) {
      const s = socket = new WebSocket(`wss://${location.host}/ws/nftp`)
      s.onmessage = e => {
        try {
          const msg = JSON.parse(e.data)
          pending.get(msg.requestId)?.(msg)
        } catch {}
      }
      s.onclose = () => {
        socket = undefined
        pending.forEach(done => done())
      }
    }
    const ws = socket
    const requestId = crypto.randomUUID()
    const timer = window.setTimeout(() => done(), 120000)
    function done(msg?: any) {
      clearTimeout(timer)
      pending.delete(requestId)
      if (
        msg?.type === `${type}_ACK` &&
        msg.data?.id &&
        (!taskId || msg.data.id === taskId)
      ) resolve(msg.data)
      else reject(new Error(msg?.data?.message || "控制连接中断或请求超时"))
    }
    pending.set(requestId, done)
    const send = () => {
      if (!pending.has(requestId)) return
      try {
        ws.send(JSON.stringify({ v: 1, type, requestId, taskId, data }))
      } catch {
        done()
      }
    }
    if (ws.readyState === WebSocket.OPEN) send()
    else if (ws.readyState === WebSocket.CONNECTING)
      ws.addEventListener("open", send, { once: true })
    else done()
  })
}

async function load(p = page.value) {
  if (disposed) return
  page.value = p
  const seq = ++sequence
  loading.value = true
  try {
    const res = await api(`/transfers?page=${p}&pageSize=20`)
    if (seq !== sequence) return
    rows.value = res.items
    total.value = res.total
  } catch (e) {
    report(e)
  } finally {
    if (seq === sequence) loading.value = false
  }
}

function choose(task?: Task) {
  selected = task
  if (picker.value) {
    picker.value.value = ""
    picker.value.click()
  }
}

function picked(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) void upload(file, selected)
}

async function upload(file: File, previous?: Task) {
  let id = previous?.id || ""
  if (id && (jobs.has(id) || locked.has(id))) return
  if (previous && (file.name !== previous.name || file.size !== previous.size)) {
    ElMessage.warning("请选择与原任务名称和大小一致的文件")
    return
  }
  const ctrl = new AbortController()
  const signal = ctrl.signal
  if (id) locked.add(id)
  try {
    let t: Task = previous
      ? await api(path(id))
      : await command("INIT", "", {
          parentId: props.parentId,
          name: file.name,
          size: file.size
        })
    if (disposed) return
    id = t.id
    if (!["PAUSED", "UPLOADING"].includes(t.state))
      throw new Error("当前任务无法续传")
    if (t.name !== file.name || t.size !== file.size || t.chunkSize <= 0)
      throw new Error("文件或分片参数不匹配")

    const job = reactive<Job>({ task: t, ctrl, stage: "校验文件" })
    jobs.set(id, job)
    locked.delete(id)
    const [whole, chunk] = await Promise.all([createSHA256(), createSHA256()])
    signal.throwIfAborted()
    whole.init()
    const chunkSize = t.chunkSize
    const verified = new Map<number, string>()

    async function read(index: number) {
      signal.throwIfAborted()
      const start = index * chunkSize
      const bytes = new Uint8Array(
        await file.slice(start, start + chunkSize).arrayBuffer()
      )
      signal.throwIfAborted()
      return bytes
    }

    async function verify() {
      const completed = new Set<number>()
      for (const { index, sha256 } of t.completedChunks) {
        const hash = verified.get(index) ||
          chunk.init().update(await read(index)).digest("hex")
        if (hash !== sha256.toLowerCase())
          throw new Error("文件内容与已上传分片不一致")
        verified.set(index, hash)
        completed.add(index)
      }
      return completed
    }

    let completed = await verify()
    signal.throwIfAborted()
    if (t.state === "PAUSED") {
      locked.add(id)
      t = await command("RESUME", id)
      signal.throwIfAborted()
      job.task = t
      locked.delete(id)
      if (t.state !== "UPLOADING" || t.chunkSize !== chunkSize)
        throw new Error("无法恢复任务，请刷新后重试")
      completed = await verify()
    }

    job.stage = "上传中"
    for (let i = 0; i < t.totalChunks; i++) {
      const bytes = await read(i)
      whole.update(bytes)
      if (completed.has(i)) continue
      const sha256 = chunk.init().update(bytes).digest("hex")
      const res = await fetch(`/api/v1${path(id)}/chunks/${i}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-CSRF-Token": csrf.value,
          "X-Chunk-SHA256": sha256
        },
        body: bytes,
        signal
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.message || `分片上传失败 (${res.status})`)
      }
      signal.throwIfAborted()
      job.task.confirmedBytes += bytes.byteLength
    }

    signal.throwIfAborted()
    locked.add(id)
    job.stage = "合并校验中"
    const result = await command("FINISH", id, { sha256: whole.digest("hex") })
    if (result.state !== "COMPLETED") throw new Error("任务未完成")
    job.task = result
    if (!disposed) {
      ElMessage.success(`${file.name} 上传完成`)
      emit("refresh")
    }
  } catch (e) {
    if (!signal.aborted) report(e)
  } finally {
    if (!signal.aborted) {
      if (id) {
        jobs.delete(id)
        locked.delete(id)
      }
      void load(previous ? page.value : 1)
    }
  }
}

async function control(t: Task, type: "PAUSE" | "CANCEL") {
  const id = t.id
  if (locked.has(id)) return
  if (type === "CANCEL") {
    try {
      await ElMessageBox.confirm(`确定取消上传「${t.name}」？`, "取消任务", {
        type: "warning",
        confirmButtonText: "取消上传",
        cancelButtonText: "返回"
      })
    } catch {
      return
    }
  }
  if (locked.has(id) || disposed) return
  locked.add(id)
  jobs.get(id)?.ctrl.abort()
  try {
    const result = await command(type, id)
    const index = rows.value.findIndex(r => r.id === id)
    if (index >= 0) rows.value[index] = result
    ElMessage.success(type === "PAUSE" ? "已暂停" : "已取消")
  } catch (e) {
    report(e)
  } finally {
    jobs.delete(id)
    locked.delete(id)
    void load()
  }
}

function percent(t: Task) {
  if (t.state === "COMPLETED") return 100
  return t.size ? Math.min(100, Math.floor(t.confirmedBytes / t.size * 100)) : 0
}

function bytes(n: number) {
  const i = n ? Math.min(4, Math.floor(Math.log(n) / Math.log(1024))) : 0
  return `${(n / 1024 ** i).toFixed(i ? 2 : 0)} ${["B", "KB", "MB", "GB", "TB"][i]}`
}

onMounted(() => load())
onBeforeUnmount(() => {
  disposed = true
  jobs.forEach(j => j.ctrl.abort())
  pending.forEach(done => done())
  socket?.close()
})
</script>

<template>
  <section class="transfer">
    <div class="toolbar">
      <strong>上传任务</strong>
      <input ref="picker" type="file" hidden @change="picked" />
      <el-button type="primary" @click="choose()">上传文件</el-button>
      <el-button :loading="loading" @click="load()">刷新</el-button>
    </div>

    <el-table :data="table" row-key="id" empty-text="暂无上传任务">
      <el-table-column prop="name" label="文件名" min-width="180" show-overflow-tooltip />
      <el-table-column label="上传进度" min-width="210">
        <template #default="{ row }">
          <el-progress
            :percentage="percent(row)"
            :status="row.state === 'COMPLETED' ? 'success' : undefined"
            :stroke-width="8"
          />
          <small>{{ bytes(row.confirmedBytes) }} / {{ bytes(row.size) }}</small>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="120">
        <template #default="{ row }">
          <el-tag
            :type="row.state === 'COMPLETED' ? 'success' :
              row.state === 'PAUSED' ? 'warning' :
              row.state === 'UPLOADING' ? 'primary' : 'info'"
          >
            {{ jobs.get(row.id)?.stage ||
              (row.state === 'UPLOADING' ? '等待续传' : labels[row.state] || row.state) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <template v-if="['UPLOADING', 'PAUSED'].includes(row.state)">
            <el-button
              v-if="row.state === 'UPLOADING'"
              link type="primary"
              :disabled="locked.has(row.id)"
              @click="control(row, 'PAUSE')"
            >暂停</el-button>
            <el-button
              v-if="!jobs.has(row.id)"
              link type="primary"
              :disabled="locked.has(row.id)"
              @click="choose(row)"
            >重选续传</el-button>
            <el-button
              link type="danger"
              :disabled="locked.has(row.id)"
              @click="control(row, 'CANCEL')"
            >取消</el-button>
          </template>
          <span v-else>—</span>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-if="total > 20"
      class="pagination"
      layout="total, prev, pager, next"
      :current-page="page"
      :page-size="20"
      :total="total"
      @current-change="load"
    />
  </section>
</template>

<style scoped>
.transfer {
  padding: 20px;
  background: var(--el-bg-color);
  border-radius: 12px;
}
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 18px;
}
.toolbar strong {
  flex: 1;
  font-size: 18px;
}
small {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.pagination {
  justify-content: flex-end;
  margin-top: 20px;
}
</style>