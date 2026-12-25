import request from "@/utils/request";

// 园区类型由省份推导（与后端 TYPE_BY_PROVINCE 一致），决定走哪套判定模块
export const PARK_TYPE_OPTIONS = [
    { value: "domestic", label: "广东", tag: "primary" },
    { value: "malaysia", label: "马来西亚", tag: "warning" },
    { value: "vietnam", label: "越南", tag: "success" },
];

export const PARK_TYPE_LABELS = PARK_TYPE_OPTIONS.reduce((acc, item) => {
    acc[item.value] = item.label;
    return acc;
}, {});

export const PARK_TYPE_TAGS = PARK_TYPE_OPTIONS.reduce((acc, item) => {
    acc[item.value] = item.tag;
    return acc;
}, {});

// 启用状态筛选：enabled 传 "true" / "false"，不传为全部
export const ENABLED_OPTIONS = [
    { value: "true", label: "启用" },
    { value: "false", label: "停用" },
];

export const getMicrogridParkMeta = () =>
    request.get("/api/microgrid-park-config/meta");
export const listMicrogridParks = (params) =>
    request.get("/api/microgrid-park-config", { params });
export const getMicrogridPark = (id) =>
    request.get(`/api/microgrid-park-config/${id}`);
export const createMicrogridPark = (data) =>
    request.post("/api/microgrid-park-config", data);
export const updateMicrogridPark = (id, data) =>
    request.put(`/api/microgrid-park-config/${id}`, data);
export const deleteMicrogridPark = (id) =>
    request.delete(`/api/microgrid-park-config/${id}`);
