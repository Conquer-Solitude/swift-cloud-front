/**
 * API 层统一出口：聚合 client、各业务接口模块与传输控制通道，业务代码统一从 "../api" 导入。
 */
export { api, csrf } from "./client";
export * from "./auth";
export * from "./files";
export * from "./shares";
export * from "./admin";
export * from "./transfers";
export { createTransferChannel } from "./transferChannel";
export type { TransferChannel } from "./transferChannel";
