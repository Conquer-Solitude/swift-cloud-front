import { computed, onBeforeUnmount, reactive, type Ref } from "vue";
import { previewBytes, previewUrl } from "../api/files";
import type { FileItem } from "../types";

export type PreviewKind = "image" | "pdf" | "text" | "audio" | "video";
const mediaTypes: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  bmp: "image/bmp", ico: "image/x-icon", pdf: "application/pdf",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac", m4a: "audio/mp4", aac: "audio/aac",
  mp4: "video/mp4", webm: "video/webm", ogv: "video/ogg", mov: "video/quicktime", m4v: "video/mp4",
};
const TEXT_EXT = [
  "txt", "md", "markdown", "json", "xml", "yaml", "yml", "csv", "log", "ini", "conf",
  "java", "js", "ts", "vue", "css", "html", "htm", "svg", "sql", "sh", "py", "c", "cpp", "h",
];
const TEXT_LIMIT = 2 * 1024 * 1024;

export function extension(name: string) {
  return name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
}

export function previewKindOf(name: string): PreviewKind | null {
  const ext = extension(name);
  if (TEXT_EXT.includes(ext)) return "text";
  if (ext === "pdf") return "pdf";
  if (!Object.hasOwn(mediaTypes, ext)) return null;
  return mediaTypes[ext].split("/")[0] as PreviewKind;
}

// 截断时让解码器保留末尾残缺的多字节字符，避免误判编码。
function decodeText(bytes: Uint8Array, truncated: boolean) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le"
    : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes, { stream: truncated });
  } catch {
    return new TextDecoder("gb18030", { fatal: true }).decode(bytes, { stream: truncated });
  }
}

export function useFilePreview(files: Ref<FileItem[]>) {
  const preview = reactive({
    visible: false, file: null as FileItem | null, kind: null as PreviewKind | null,
    url: "", text: "", truncated: false, loading: false, error: "",
  });
  const images = computed(() => files.value.filter(f => f.kind === "FILE" && previewKindOf(f.name) === "image"));
  const imageIndex = computed(() => images.value.findIndex(f => f.id === preview.file?.id));
  let controller: AbortController | undefined;

  async function openPreview(row: FileItem) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    const kind = previewKindOf(row.name);
    Object.assign(preview, { visible: true, file: row, kind, url: "", text: "", truncated: false, loading: true, error: "" });
    try {
      if (!kind) throw new Error("该文件类型暂不支持在线预览，请下载后查看");
      if (kind === "text") {
        const bytes = await previewBytes(row, 0, Math.min(row.size, TEXT_LIMIT), "text/plain", signal);
        if (signal.aborted) return;
        preview.truncated = row.size > TEXT_LIMIT;
        preview.text = decodeText(bytes, preview.truncated);
      } else if (kind !== "pdf") {
        // 先用一个字节确认权限和类型，原生媒体元素无法直接展示服务端的错误消息。
        if (!row.size) throw new Error("空文件无法预览");
        await previewBytes(row, 0, 1, mediaTypes[extension(row.name)], signal);
        if (!signal.aborted) preview.url = previewUrl(row.id);
      }
    } catch (error) {
      if (!signal.aborted) preview.error = error instanceof Error && !(error instanceof TypeError)
        ? error.message : "预览失败，请检查网络或文件格式";
    } finally {
      if (!signal.aborted) preview.loading = false;
    }
  }

  function changeImage(step: number) {
    const next = images.value[imageIndex.value + step];
    if (next) void openPreview(next);
  }

  function closePreview() {
    controller?.abort();
    preview.visible = false;
    preview.file = null;
    preview.text = preview.url = preview.error = "";
    preview.loading = false;
  }
  onBeforeUnmount(closePreview);
  return { preview, openPreview, closePreview, changeImage, images, imageIndex };
}
