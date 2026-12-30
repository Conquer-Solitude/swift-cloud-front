/**
 * 文件下载工具：小文件或超大文件通过单连接获取正文，中等大小文件使用多线程 HTTP Range 分片并行下载后合并保存。
 */
import { fetchContent, fileContentUrl } from "../api";

/** 并发线程数 */
const THREADS = 4;
/** 每个 Range 分片大小（8 MiB） */
const CHUNK_SIZE = 8 * 1024 * 1024;
/** 小于该大小直接单连接下载（分片调度没有收益） */
const MIN_PARALLEL_SIZE = 16 * 1024 * 1024;
/** 超过该大小不做内存合并，回退单连接下载，避免占用过多浏览器内存 */
const MAX_PARALLEL_SIZE = 512 * 1024 * 1024;

export interface DownloadProgress {
  loadedBytes: number;
  totalBytes: number;
}

/** 触发浏览器保存 Blob */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 延迟释放，给浏览器留出读取 Blob 的时间
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** 单连接直接读取 Blob，校验通过后才创建下载链接。 */
export async function downloadSingle(url: string, name?: string, size?: number) {
  const file = await fetchContent(url, size);
  saveBlob(file.blob, file.name || name || "下载文件");
}

/**
 * 下载文件：中等大小文件使用多线程 Range 并行下载。
 * - 每个分片都校验 HTTP 206、完整 Content-Range 和长度，异常时抛出并回退单连接下载；
 * - 返回是否使用了多线程下载。
 */
export async function downloadFileSmart(
  id: string,
  name: string,
  size: number,
  onProgress?: (p: DownloadProgress) => void
): Promise<{ parallel: boolean }> {
  if (!size || size < MIN_PARALLEL_SIZE || size > MAX_PARALLEL_SIZE) {
    await downloadSingle(fileContentUrl(id), name, size);
    return { parallel: false };
  }

  const total = size;
  const ranges: { start: number; end: number; index: number }[] = [];
  let index = 0;
  for (let start = 0; start < total; start += CHUNK_SIZE) {
    ranges.push({ start, end: Math.min(total - 1, start + CHUNK_SIZE - 1), index: index++ });
  }
  const parts: Blob[] = new Array(ranges.length);
  const controller = new AbortController();
  let next = 0;
  let loaded = 0;

  async function worker() {
    while (next < ranges.length) {
      const r = ranges[next++];
      const { blob } = await fetchContent(fileContentUrl(id), total, controller.signal, r);
      parts[r.index] = blob;
      loaded += blob.size;
      onProgress?.({ loadedBytes: loaded, totalBytes: total });
    }
  }

  try {
    const workers = Array.from({ length: Math.min(THREADS, ranges.length) }, () => worker());
    await Promise.all(workers);
    saveBlob(new Blob(parts, { type: "application/octet-stream" }), name);
    return { parallel: true };
  } catch (err) {
    controller.abort();
    parts.length = 0;
    // 多线程失败（例如服务端不支持 Range 或网络异常）时回退到单连接下载
    console.warn("多线程下载失败，回退单连接下载", err);
    await downloadSingle(fileContentUrl(id), name, size);
    return { parallel: false };
  }
}
