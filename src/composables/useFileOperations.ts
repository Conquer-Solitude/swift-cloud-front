/**
 * 文件操作与弹窗逻辑：新建文件夹、下载、重命名、移动/复制目录选择器、删除、回收站恢复/彻底删除、个人设置与修改密码。
 */
import { reactive, type Ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  changePassword,
  copyFile,
  createFolder,
  deleteFile,
  listChildItems,
  moveFile,
  purgeTrashItem,
  renameFile,
  restoreTrashItem,
} from "../api";
import type { Breadcrumb, FileItem } from "../types";
import { downloadFileSmart } from "../utils/download";

export interface FileOperationsDeps {
  currentParentId: Ref<string>;
  loadFiles: () => Promise<void>;
  refreshAll: () => Promise<void>;
}

export function useFileOperations({ currentParentId, loadFiles, refreshAll }: FileOperationsDeps) {
  const folderDialog = reactive({ visible: false, name: "", submitting: false });
  const opDialog = reactive({
    visible: false,
    mode: "move" as "move" | "copy",
    target: null as FileItem | null,
    destId: "root",
    destCrumbs: [{ id: "root", name: "全部文件" }] as Breadcrumb[],
    folders: [] as FileItem[],
    loading: false,
    submitting: false,
    newName: "",
  });
  const profileDialog = reactive({
    visible: false,
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
    submitting: false,
  });

  function openNewFolder() {
    folderDialog.name = "";
    folderDialog.visible = true;
  }

  async function submitNewFolder() {
    const name = folderDialog.name.trim();
    if (!name) {
      ElMessage.warning("请输入文件夹名称");
      return;
    }
    folderDialog.submitting = true;
    try {
      await createFolder(currentParentId.value, name);
      ElMessage.success("文件夹创建成功");
      folderDialog.visible = false;
      await loadFiles();
    } finally {
      folderDialog.submitting = false;
    }
  }

  /** 下载文件：中等大小文件自动使用多线程 Range 分片并行下载，其余走单连接下载 */
  async function downloadFile(row: FileItem) {
    try {
      const { parallel } = await downloadFileSmart(row.id, row.name, row.size);
      if (parallel) ElMessage.success(`${row.name} 下载完成`);
    } catch (error) {
      ElMessage.error(error instanceof Error && !(error instanceof TypeError) ? error.message : "下载失败，请检查网络后重试");
    }
  }

  /** 重命名：弹出输入框，名称未变化时直接返回 */
  async function renameItem(row: FileItem) {
    try {
      const { value } = await ElMessageBox.prompt("请输入新名称", "重命名", {
        inputValue: row.name,
        confirmButtonText: "保存",
        cancelButtonText: "取消",
        inputValidator: (v) => (v && v.trim() ? true : "名称不能为空"),
      });
      const name = value.trim();
      if (name === row.name) return;
      await renameFile(row.id, name);
      ElMessage.success("重命名成功");
      await loadFiles();
    } catch {
      // cancelled
    }
  }

  async function loadPickerFolders(parentId: string) {
    opDialog.loading = true;
    try {
      const res = await listChildItems(parentId);
      const list: FileItem[] = Array.isArray(res) ? res : res?.items || [];
      opDialog.folders = list.filter(
        (item) => item.kind === "FOLDER" && !(opDialog.mode === "move" && item.id === opDialog.target?.id)
      );
    } finally {
      opDialog.loading = false;
    }
  }

  function openMoveOrCopy(row: FileItem, mode: "move" | "copy") {
    opDialog.mode = mode;
    opDialog.target = row;
    opDialog.destId = "root";
    opDialog.destCrumbs = [{ id: "root", name: "全部文件" }];
    opDialog.newName = mode === "copy" ? `${row.name} - 副本` : row.name;
    opDialog.visible = true;
    loadPickerFolders("root");
  }

  function enterPickerFolder(folder: FileItem) {
    opDialog.destId = folder.id;
    opDialog.destCrumbs.push({ id: folder.id, name: folder.name });
    loadPickerFolders(folder.id);
  }

  function jumpPickerCrumb(idx: number) {
    opDialog.destCrumbs = opDialog.destCrumbs.slice(0, idx + 1);
    opDialog.destId = opDialog.destCrumbs[idx].id;
    loadPickerFolders(opDialog.destId);
  }

  async function submitMoveOrCopy() {
    if (!opDialog.target) return;
    if (opDialog.mode === "copy" && !opDialog.newName.trim()) {
      ElMessage.warning("请输入目标名称");
      return;
    }
    opDialog.submitting = true;
    try {
      if (opDialog.mode === "move") {
        await moveFile(opDialog.target.id, opDialog.destId);
        ElMessage.success("移动成功");
      } else {
        await copyFile(opDialog.target.id, opDialog.destId, opDialog.newName.trim());
        ElMessage.success("复制成功");
      }
      opDialog.visible = false;
      await refreshAll();
    } finally {
      opDialog.submitting = false;
    }
  }

  async function deleteItem(row: FileItem) {
    try {
      await ElMessageBox.confirm(`确定将“${row.name}”移入回收站吗？`, "移入回收站", {
        type: "warning",
        confirmButtonText: "移入回收站",
        cancelButtonText: "取消",
      });
      await deleteFile(row.id);
      ElMessage.success("已移入回收站");
      await refreshAll();
    } catch {
      // cancelled
    }
  }

  /** 恢复回收站项目：名称未改动时不传 name 字段，由后端按原名恢复 */
  async function restoreTrash(row: FileItem) {
    try {
      const { value } = await ElMessageBox.prompt("可直接恢复，或指定新名称：", "恢复文件", {
        inputValue: row.name,
        confirmButtonText: "恢复",
        cancelButtonText: "取消",
        inputValidator: (v) => (v && v.trim() ? true : "名称不能为空"),
      });
      const name = value.trim();
      const body = name && name !== row.name ? { name } : {};
      await restoreTrashItem(row.id, body);
      ElMessage.success("恢复成功");
      await refreshAll();
    } catch {
      // cancelled
    }
  }

  async function purgeTrash(row: FileItem) {
    try {
      await ElMessageBox.confirm(`确定彻底删除“${row.name}”吗？此操作无法撤销。`, "彻底删除", {
        type: "error",
        confirmButtonText: "彻底删除",
        cancelButtonText: "取消",
      });
      await purgeTrashItem(row.id);
      ElMessage.success("已彻底删除");
      await refreshAll();
    } catch {
      // cancelled
    }
  }

  function openProfile() {
    profileDialog.oldPassword = "";
    profileDialog.newPassword = "";
    profileDialog.confirmPassword = "";
    profileDialog.visible = true;
  }

  async function submitPassword() {
    if (!profileDialog.oldPassword || !profileDialog.newPassword) {
      ElMessage.warning("请填写原密码和新密码");
      return;
    }
    if (profileDialog.newPassword !== profileDialog.confirmPassword) {
      ElMessage.warning("两次输入的新密码不一致");
      return;
    }
    profileDialog.submitting = true;
    try {
      await changePassword(profileDialog.oldPassword, profileDialog.newPassword);
      ElMessage.success("密码修改成功");
      profileDialog.visible = false;
    } finally {
      profileDialog.submitting = false;
    }
  }

  return {
    folderDialog,
    opDialog,
    profileDialog,
    openNewFolder,
    submitNewFolder,
    downloadFile,
    renameItem,
    openMoveOrCopy,
    enterPickerFolder,
    jumpPickerCrumb,
    submitMoveOrCopy,
    deleteItem,
    restoreTrash,
    purgeTrash,
    openProfile,
    submitPassword,
  };
}
