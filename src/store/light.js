import { defineStore } from "pinia";

export const useLightStore = defineStore("light", {
    state: () => ({
        // 来自 forecast.js
        continueData: null,
        activeTab: "upload",

        // 来自 loadpreformStore.js
        formData: {
            /* 基本参数 */
            time_granularity: 24, // 默认24小时粒度
            location: "",
            demand_price: 36.1, // 需量电价

            /* 光伏 */
            pv_cost: 3, // 光伏成本
            pv_depreciation_years: 20, // 光伏折旧年限
            pv_max_capacity: 9999, // 光伏最大装机容量
            pv_sell_grid: false, // 是否光伏上网
            sell_price: 0.45, // 光伏上网电价
            max_sell_ratio: 50, // 最大上网比例

            /* 储能 */
            storage_cost: 0.75, // 储能成本
            storage_depreciation_years: 7, // 储能折旧年限
            storage_max_cycles: 8000, // 储能最大循环次数
            storage_max_capacity: 9999, // 储能最大容量
            storage_power_capacity_ratio: 0.5, // 储能功率容量比
            CE_ess: 88, // 储能系统转换效率

            /* 经济参数 */
            discount_rate: 0.08, // 折现率
            tax_rate: 0.1, // 所得税率

            /* 贷款 */
            has_loan: false, // 是否贷款
            loan_amount: 0, //	贷款金额
            loan_annual_rate: 0.05, // 贷款年利率
            loan_term: 8, // 贷款期限

            /* 投资模式与已有设备 (V2.0) */
            investment_mode: "pv_storage",
            existing_pv_capacity_kw: 0,
            existing_storage_capacity_kwh: 0,
            existing_storage_power_kw: 0,

            /* 工程约束 (V2.0) */
            new_pv_min_capacity_kw: 0,
            new_storage_min_capacity_kwh: 0,
            initial_soc: 0.5,
            soc_min: 0.05,
            soc_max: 0.95,
            allow_grid_charge: true,
            allow_no_investment: true,
            load_unit: "MW",
        },

        // 两个文件
        uploadedLoadFile: null,
        uploadedPriceFile: null,

        // 来自 loadpreStageStore.js
        stage: 0, // 0:初始状态 1:处理中 2:处理完成
        responseData: null,
        activeHistoryRecordId: null,

        detailData: null, //选中历史记录中的某条数据
    }),

    getters: {
        // 表单验证状态
        isValid: (state) => {
            const f = state.formData;
            const hasLocation = Array.isArray(f.location)
                ? f.location.length > 0
                : Boolean(f.location);
            const base =
                hasLocation &&
                Number(f.storage_cost) > 0 &&
                Number(f.pv_cost) > 0 &&
                f.discount_rate !== "" &&
                Number(f.tax_rate) >= 0;
            if (!base) return false;
            if (f.investment_mode === "pv_only") {
                return Number(f.pv_max_capacity) > 0;
            }
            if (f.investment_mode === "storage_only") {
                return Number(f.storage_max_capacity) > 0;
            }
            return (
                Number(f.pv_max_capacity) > 0 &&
                Number(f.storage_max_capacity) > 0
            );
        },

        // 文件上传状态
        hasFile: (state) =>
            state.uploadedLoadFile !== null && state.uploadedPriceFile !== null,

        // 预测结果访问
        record: (state) => state.responseData,
        predictionData: (state) => state.responseData?.predictionData,
    },

    actions: {
        setActiveTab(tab) {
            if (tab === "upload" || tab === "history") {
                this.activeTab = tab;
            }
        },

        // 表单操作
        updateFormData(newData) {
            Object.assign(this.formData, newData);
        },

        setFile({ fileType, file }) {
            if (fileType === "load") {
                this.uploadedLoadFile = file;
            } else if (fileType === "price") {
                this.uploadedPriceFile = file;
            }
        },

        removeFile(fileType) {
            if (fileType === "load") {
                this.uploadedLoadFile = null;
            } else if (fileType === "price") {
                this.uploadedPriceFile = null;
            }
        },

        resetFileOnly() {
            this.uploadedLoadFile = null;
            this.uploadedPriceFile = null;
        },

        resetForm() {
            this.formData = {
                storage_cost: "",
                pv_cost: 0,
                time_granularity: 24,
                location: "",
                demand_price: null,
                pv_depreciation_years: 20,
                pv_max_capacity: null,
                storage_depreciation_years: 7,
                storage_max_cycles: 8000,
                storage_max_capacity: null,
                storage_power_capacity_ratio: 0.5,
                discount_rate: 0.08,
                tax_rate: 0.25,
                has_loan: false,
                loan_amount: 0,
                loan_annual_rate: 0.05,
                loan_term: 8,
                pv_sell_grid: false,
                sell_price: 0,
                max_sell_ratio: 50,
                investment_mode: "pv_storage",
                existing_pv_capacity_kw: 0,
                existing_storage_capacity_kwh: 0,
                existing_storage_power_kw: 0,
                new_pv_min_capacity_kw: 0,
                new_storage_min_capacity_kwh: 0,
                initial_soc: 0.5,
                soc_min: 0.05,
                soc_max: 0.95,
                allow_grid_charge: true,
                allow_no_investment: true,
                load_unit: "MW",
            };
            this.uploadedLoadFile = null;
            this.uploadedPriceFile = null;
        },

        // 预测流程控制
        setStageZero() {
            this.stage = 0;
        },
        setStageOne() {
            this.stage = 1;
        },
        setStageTwo() {
            this.stage = 2;
        },
        setCompleted(responseData) {
            const normalizedData = { ...responseData };
            if (normalizedData.formData) {
                const loc = normalizedData.formData.location;
                if (typeof loc === "string") {
                    try {
                        const parsed = JSON.parse(loc);
                        normalizedData.formData.location = Array.isArray(parsed)
                            ? parsed
                            : [loc];
                    } catch {
                        normalizedData.formData.location = loc
                            .split(",")
                            .map((item) => item.trim())
                            .filter(Boolean);
                    }
                }
            }
            this.responseData = normalizedData;
        },
        resetStage() {
            this.stage = 0;
            this.responseData = null;
        },
        set_activeHistoryRecordId(id) {
            this.activeHistoryRecordId = id;
        },

        set_detailData(data) {
            this.activeHistoryRecordId = data.id;
            this.detailData = data;
        },
    },

    // 保留原loadpreStageStore的持久化配置
    persist: true,
});
