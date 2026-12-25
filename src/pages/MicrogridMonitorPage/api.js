import request from "@/utils/request";

/** 最近一轮盯盘结果（只读快照，不触发取数） */
export const getLatestRound = () => request.get("/api/microgrid-monitor/latest");

/** 最近 7 天每日统计：该日期是否已有数据 */
export const getMonitorDays = (params) => request.get("/api/microgrid-monitor/days", { params });

/** 某日期最后一条轮次（无数据时 data 为 null） */
export const getMonitorDay = (date) =>
  request.get("/api/microgrid-monitor/day", { params: { date } });

/** 删除某日期全部数据（库 + 快照文件） */
export const deleteMonitorDay = (date) =>
  request.delete("/api/microgrid-monitor/day", { params: { date } });

/** 重新抓取某日期全部数据（该日期必须已删除干净，单次约 1 分钟） */
export const refetchMonitorDay = (date) =>
  request.post("/api/microgrid-monitor/refetch", { date }, { timeout: 300000 });
