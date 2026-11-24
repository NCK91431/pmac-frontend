/* 微电网收益模拟：参数、上传、电费单识别与任务状态统一管理 */
import { defineStore } from "pinia";
import {
    submitSimulation,
    fetchSimulation,
    parseElectricBill,
} from "@/pages/MicrogridPage/Simulation/api";

const MAX_BILL_SIZE = 5 * 1024 * 1024;
const MAX_ZIP_SIZE = 100 * 1024 * 1024;
/* 算法契约：单任务总预算 40 分钟，前端轮询 3 秒/次 */
const POLL_INTERVAL = 3000;
const MAX_WAIT_SECONDS = 40 * 60;

const defaultForm = () => ({
    powerKw: 1300.0,
    energyKwh: 2610.0,
    gridLimitKw: 1800.0,
    efficiency: 0.88,
    initialSoc: 0.0,
    socMin: 0.0,
    socMax: 1.0,
    userFlat: 0.56,
    balanceFlat: 0.375,
    annualPrice: 0.37214,
    exportPrice: 0,
    maxGapMinutes: 5.0,
    limitMode: "charging",
    allowPooling: true,
    dailyTerminal: false,
});

const idleTask = () => ({
    id: null,
    status: "idle",
    report: null,
    errorMessage: "",
    elapsed: 0,
});

/* 模块级：计时器与识别序号不进入响应式状态 */
let pollTimer = null;
let elapsedTimer = null;
let recognizeSeq = 0;
let pollingActive = false;
let pollGeneration = 0;
let submitGeneration = 0;
let pageActive = false;

const round8 = (value) => Number(Number(value).toFixed(8));

const isResultValid = (result) =>
    !!(
        result &&
        Array.isArray(result.flat_detail_list) &&
        result.flat_detail_list.length > 0 &&
        Number(result.flat_total_price) > 0
    );

export const useMicrogridSimulationStore = defineStore("microgridSimulation", {
    state: () => ({
        activeStep: 1,
        form: defaultForm(),
        confirmations: { use_common_date_range: false },
        billFile: null,
        billPreview: "",
        recognition: { status: "idle", result: null, error: "" },
        zipFile: null,
        task: idleTask(),
    }),
    getters: {
        recognitionValid(state) {
            return (
                state.recognition.status === "success" &&
                isResultValid(state.recognition.result)
            );
        },
        billPriceRows(state) {
            return state.recognition.result?.flat_detail_list || [];
        },
        canGenerate(state) {
            return (
                state.recognition.status === "success" &&
                isResultValid(state.recognition.result) &&
                !!state.zipFile &&
                state.task.status !== "submitting" &&
                state.task.status !== "running"
            );
        },
    },
    actions: {
        setActiveStep(step) {
            this.activeStep = Math.max(this.activeStep, step);
        },

        clearTimers() {
            if (pollTimer) clearTimeout(pollTimer);
            if (elapsedTimer) clearInterval(elapsedTimer);
            pollTimer = null;
            elapsedTimer = null;
            pollingActive = false;
            pollGeneration += 1;
        },

        releasePreview() {
            if (this.billPreview) URL.revokeObjectURL(this.billPreview);
            this.billPreview = "";
        },

        /* 选图：校验 → 生成预览 → 自动识别；换图时旧请求结果作废 */
        setBillFile(file) {
            this.releasePreview();
            recognizeSeq += 1;
            if (!file) {
                this.billFile = null;
                this.recognition = { status: "idle", result: null, error: "" };
                return;
            }
            const typeOk =
                ["image/jpeg", "image/jpg", "image/png"].includes(file.type) &&
                /\.(jpg|jpeg|png)$/i.test(file.name);
            if (!typeOk) {
                this.billFile = null;
                this.recognition = {
                    status: "failed",
                    result: null,
                    error: "电费单只支持 JPG/PNG 图片",
                };
                return;
            }
            if (file.size > MAX_BILL_SIZE) {
                this.billFile = null;
                this.recognition = {
                    status: "failed",
                    result: null,
                    error: "电费单图片不得超过 5MB",
                };
                return;
            }
            this.billFile = file;
            this.billPreview = URL.createObjectURL(file);
            this.recognition = { status: "idle", result: null, error: "" };
            this.recognizeBill();
        },

        /* 移除电费单：清空预览、作废进行中的识别请求 */
        clearBillFile() {
            this.setBillFile(null);
        },

        async recognizeBill() {
            if (!this.billFile) return;
            const seq = ++recognizeSeq;
            this.recognition = { status: "parsing", result: null, error: "" };

            const formData = new FormData();
            formData.append("billImage", this.billFile);

            try {
                const res = await parseElectricBill(formData);
                if (seq !== recognizeSeq) return;

                const result = res.data || {};
                if (!isResultValid(result)) {
                    this.recognition = {
                        status: "failed",
                        result,
                        error: "未识别到有效的平段电价，请更换清晰的电费单图片后重试",
                    };
                    return;
                }

                this.recognition = { status: "success", result, error: "" };
                /* 回填 STEP 1：合计平段电价 → 用户平段电价；电能电费(平) → 平衡机制平段基准价 */
                this.form.userFlat = round8(result.flat_total_price);
                if (result.energy_price_flat != null) {
                    this.form.balanceFlat = round8(result.energy_price_flat);
                }
            } catch (err) {
                if (seq !== recognizeSeq) return;
                this.recognition = {
                    status: "failed",
                    result: null,
                    error:
                        err.response?.data?.error ||
                        err.message ||
                        "电费单识别失败",
                };
            }
        },

        /* 选 ZIP：返回空字符串表示成功，否则返回错误文案 */
        setZipFile(file) {
            if (!file) {
                this.zipFile = null;
                return "";
            }
            if (!file.name.toLowerCase().endsWith(".zip")) {
                this.zipFile = null;
                return "负荷监测数据包仅支持 ZIP 格式";
            }
            if (file.size > MAX_ZIP_SIZE) {
                this.zipFile = null;
                return "ZIP 压缩包不得超过 100MB";
            }
            this.zipFile = file;
            return "";
        },

        clearZipFile() {
            this.zipFile = null;
        },

        /* 表单字段 → 后端/算法参数名 */
        buildParams() {
            return {
                power_kw: Number(this.form.powerKw),
                energy_kwh: Number(this.form.energyKwh),
                grid_limit_kw: Number(this.form.gridLimitKw),
                efficiency: Number(this.form.efficiency),
                initial_soc: Number(this.form.initialSoc),
                soc_min: Number(this.form.socMin),
                soc_max: Number(this.form.socMax),
                user_flat: Number(this.form.userFlat),
                balance_flat: Number(this.form.balanceFlat),
                annual_price: Number(this.form.annualPrice),
                export_price_yuan_per_kwh: Number(this.form.exportPrice),
                max_gap_minutes: Number(this.form.maxGapMinutes),
                limit_mode: this.form.limitMode,
                allow_pooling: this.form.allowPooling,
                daily_terminal: this.form.dailyTerminal,
            };
        },

        async generateReport() {
            if (!this.canGenerate) return;

            this.task = { ...idleTask(), status: "submitting" };
            const submitToken = ++submitGeneration;

            const formData = new FormData();
            formData.append("params", JSON.stringify(this.buildParams()));
            formData.append(
                "confirmations",
                JSON.stringify({
                    allow_interpolation: true,
                    keep_negative_load_points: true,
                    use_common_date_range: !!this.confirmations
                        .use_common_date_range,
                })
            );
            formData.append("dataZip", this.zipFile);

            try {
                const res = await submitSimulation(formData);
                if (submitToken !== submitGeneration) return;

                const data = res.data?.data;
                if (!data || !data.id) throw new Error("未返回任务编号");

                this.task = {
                    ...this.task,
                    id: data.id,
                    status: "running",
                    elapsed: 0,
                };
                this.activeStep = 3;
                if (!pageActive) return;
                this.clearTimers();
                pollingActive = true;
                elapsedTimer = setInterval(() => {
                    this.task.elapsed += 1;
                }, 1000);
                pollTimer = setTimeout(() => this.pollStatus(), POLL_INTERVAL);
            } catch (err) {
                if (submitToken !== submitGeneration) return;
                this.task = {
                    ...idleTask(),
                    status: "failed",
                    errorMessage:
                        err.response?.data?.error ||
                        err.message ||
                        "提交测算任务失败",
                };
            }
        },

        /* 页面重新进入时，若任务仍在测算则恢复计时与轮询 */
        resumePolling() {
            pageActive = true;
            if (this.task.status !== "running" || !this.task.id) return;
            this.clearTimers();
            pollingActive = true;
            elapsedTimer = setInterval(() => {
                this.task.elapsed += 1;
            }, 1000);
            pollTimer = setTimeout(() => this.pollStatus(), POLL_INTERVAL);
        },

        async pollStatus() {
            const taskId = this.task.id;
            const generation = pollGeneration;
            if (!pollingActive || !taskId) return;

            try {
                const res = await fetchSimulation(taskId);
                if (
                    !pollingActive ||
                    pollGeneration !== generation ||
                    this.task.id !== taskId
                ) {
                    return;
                }

                const data = res.data?.data;
                if (!data) throw new Error("返回数据为空");

                if (data.status === "success") {
                    this.clearTimers();
                    this.task = {
                        ...this.task,
                        status: "success",
                        report: data.report,
                        errorMessage: "",
                    };
                    this.activeStep = 3;
                    return;
                }
                if (data.status === "failed") {
                    this.clearTimers();
                    this.task = {
                        ...this.task,
                        status: "failed",
                        errorMessage:
                            data.error_message || "算法服务测算失败，请稍后重试",
                    };
                    return;
                }
            } catch (err) {
                if (
                    !pollingActive ||
                    pollGeneration !== generation ||
                    this.task.id !== taskId
                ) {
                    return;
                }
                console.warn("查询测算状态失败:", err.message);
            }

            if (this.task.elapsed >= MAX_WAIT_SECONDS) {
                this.clearTimers();
                this.task = {
                    ...this.task,
                    status: "failed",
                    errorMessage:
                        "测算超时，任务仍在后台执行，请稍后刷新页面查看结果",
                };
                return;
            }
            pollTimer = setTimeout(() => this.pollStatus(), POLL_INTERVAL);
        },

        resetReport() {
            submitGeneration += 1;
            this.clearTimers();
            this.task = idleTask();
            this.activeStep = 1;
        },

        /* 页面卸载只停定时器；预览 URL 保留在 store，供返回页面时继续展示 */
        dispose() {
            pageActive = false;
            this.clearTimers();
        },
    },
});
