import request from "@/utils/request";

export const USER_TYPE_OPTIONS = [
    { value: "hospital", label: "医院" },
    { value: "charging_station", label: "充电桩" },
    { value: "commercial", label: "商业" },
    { value: "manufacturing", label: "制造业" },
    { value: "other", label: "其他" },
];

export const USER_TYPE_LABELS = USER_TYPE_OPTIONS.reduce((acc, item) => {
    acc[item.value] = item.label;
    return acc;
}, {});

export const SIGNED_STATUS_OPTIONS = [
    { value: "signed", label: "已签约" },
    { value: "pending", label: "待签约" },
    { value: "unsigned", label: "未签约" },
];

export const SIGNED_STATUS_LABELS = SIGNED_STATUS_OPTIONS.reduce(
    (acc, item) => {
        acc[item.value] = item.label;
        return acc;
    },
    {},
);

// 签约状态对应的标签配色：已签约绿、待签约橙、未签约灰
export const SIGNED_STATUS_TAGS = {
    signed: "success",
    pending: "warning",
    unsigned: "info",
};

export const PV_REGION_OPTIONS = [
    { value: "gd", label: "广东省内", ratio: "1.7:1:0.38" },
    { value: "sz", label: "深圳", ratio: "1.53:1:0.32" },
    { value: "szlv", label: "深圳低压", ratio: "1.3553:1:0.2894" },
    { value: "ice", label: "冰蓄冷", ratio: "1.65:1:0.25" },
];

export const PV_REGION_LABELS = PV_REGION_OPTIONS.reduce((acc, item) => {
    acc[item.value] = item.label;
    return acc;
}, {});

export const PV_GRID_TYPE_OPTIONS = [
    { value: "full_grid", label: "全额上网" },
    { value: "self_use_surplus", label: "自发自用余电上网" },
    { value: "off_grid", label: "离网" },
];

export const PV_GRID_TYPE_LABELS = PV_GRID_TYPE_OPTIONS.reduce((acc, item) => {
    acc[item.value] = item.label;
    return acc;
}, {});

export const DATA_SOURCE_LABELS = {
    trading_center: "交易中心",
    miniprogram: "小程序",
};

export const FORMAT_OPTIONS = [
    {
        value: "trading_center",
        label: "交易中心下载版",
        desc: "宽表格式：一行代表一天，24 个小时点横向展开。",
        cols: "序号 · 编码 · 名称 · 日期 · 00:00 … 23:00（共 28 列）",
        icon: "bi-table",
    },
    {
        value: "miniprogram",
        label: "小程序下载版",
        desc: "长表格式：一天 24 行，每小时一行。",
        cols: "序号 · 编码 · 名称 · 用电日期 · 分时 · 实际用电量（兆瓦时）（共 6 列）",
        icon: "bi-list-ul",
    },
];

export const listCustomers = (params) =>
    request.get("/api/retail-customers", { params });
export const listPullableFromContracts = () =>
    request.get("/api/retail-customers/pullable-from-contracts");
export const refreshSignedStatus = () =>
    request.post("/api/retail-customers/refresh-signed-status");
export const getCustomer = (id) => request.get(`/api/retail-customers/${id}`);
export const createCustomer = (data) =>
    request.post("/api/retail-customers", data);
export const updateCustomer = (id, data) =>
    request.put(`/api/retail-customers/${id}`, data);
export const deleteCustomer = (id) =>
    request.delete(`/api/retail-customers/${id}`);
export const listUsage = (id, params) =>
    request.get(`/api/retail-customers/${id}/usage`, { params });
export const getUsageView = (id, params = {}) =>
    request.get(`/api/retail-customers/${id}/usage/view`, { params });
export const deleteUsage = (id, dates) =>
    request.delete(`/api/retail-customers/${id}/usage`, {
        data: { dates },
    });
export const deleteAllUsage = (id) =>
    request.delete(`/api/retail-customers/${id}/usage/all`);
export const validateUsage = (id, formData) =>
    request.post(`/api/retail-customers/${id}/usage/validate`, formData);
export const importUsage = (id, token) =>
    request.post(`/api/retail-customers/${id}/usage/import`, { token });
