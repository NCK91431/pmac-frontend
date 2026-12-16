import request from "@/utils/request";

export const CURVE_MODE_LABELS = {
    standard: "标准曲线",
    custom: "自定义曲线",
};

export const createUpload = (formData) =>
    request.post("/api/retail-contracts/uploads", formData);
export const getUpload = (id) =>
    request.get(`/api/retail-contracts/uploads/${id}`);
export const retryUpload = (id) =>
    request.post(`/api/retail-contracts/uploads/${id}/retry`);
export const confirmUpload = (id) =>
    request.post(`/api/retail-contracts/uploads/${id}/confirm`);
export const cancelUpload = (id) =>
    request.delete(`/api/retail-contracts/uploads/${id}`);
export const listContracts = (params) =>
    request.get("/api/retail-contracts", { params });
export const getContract = (id) => request.get(`/api/retail-contracts/${id}`);
export const removeContract = (id) =>
    request.delete(`/api/retail-contracts/${id}`);
export const fetchContractFile = (id) =>
    request.get(`/api/retail-contracts/${id}/file`, { responseType: "blob" });

/* 原合同预览：token 在请求头，不能用直链，只能取 blob 后开新窗口 */
export const openContractFile = async (id) => {
    const res = await fetchContractFile(id);
    const url = URL.createObjectURL(res.data);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
};
