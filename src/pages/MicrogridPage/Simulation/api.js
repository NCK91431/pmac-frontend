/* 微电网收益模拟接口 */
import request from "@/utils/request";

/* 识别电费单平段电价：multipart/form-data，字段 billImage */
export function parseElectricBill(formData) {
    return request.post("/api/parse-electric-bill", formData, {
        timeout: 90000,
    });
}

/* 提交测算任务：multipart/form-data，包含 params / confirmations / dataZip */
export function submitSimulation(formData) {
    return request.post("/api/microgrid/simulation", formData, {
        timeout: 600000,
    });
}

/* 查询任务状态与报告 */
export function fetchSimulation(id) {
    return request.get(`/api/microgrid/simulation/${id}`);
}

/* 下载示例资料：bill / zip，返回文件流 */
export function downloadSampleFile(type) {
    return request.get(`/api/sample-download/${type}`, {
        responseType: "blob",
        timeout: 60000,
    });
}
