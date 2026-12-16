import { defineStore } from "pinia";
import { getRatioStatus, getRatioCurve, importRatioFile, deleteRatioYear } from "@/pages/MarketCurvePage/api";
import {
    buildMonthlyCurves,
    buildMonthlyShares,
    buildDailyCurve,
    buildDailyShares,
} from "@/utils/marketCurveEngine";

const EMPTY_STATUS = { days: 0, expected_days: 365, complete: false };

const emptyByType = () => ({ bil: { ...EMPTY_STATUS }, cent: { ...EMPTY_STATUS } });

export const useMarketCurveStore = defineStore("marketCurve", {
    state: () => ({
        year: 2026,
        source: "bil",
        statusByType: emptyByType(),
        daysByType: { bil: [], cent: [] },
        loading: false,
        importing: false,
        error: "",
    }),
    getters: {
        status: (state) => state.statusByType[state.source] || { ...EMPTY_STATUS },
        days: (state) => state.daysByType[state.source] || [],
        hasData() {
            return this.days.length > 0;
        },
        dates() {
            return this.days.map((day) => day.date);
        },
        monthlyCurves() {
            return buildMonthlyCurves(this.days);
        },
        monthlyShares() {
            return buildMonthlyShares(this.days);
        },
        dailyCurve: (state) => (date) => buildDailyCurve(state.daysByType[state.source], date),
        dailyShares: (state) => (date) => buildDailyShares(state.daysByType[state.source], date),
    },
    actions: {
        async load(year = this.year) {
            this.year = year;
            this.loading = true;
            this.error = "";
            try {
                const [bilStatus, centStatus, bilCurve, centCurve] = await Promise.all([
                    getRatioStatus(year, "bil"),
                    getRatioStatus(year, "cent"),
                    getRatioCurve(year, "bil"),
                    getRatioCurve(year, "cent"),
                ]);
                this.statusByType = {
                    bil: bilStatus.data?.data || { ...EMPTY_STATUS },
                    cent: centStatus.data?.data || { ...EMPTY_STATUS },
                };
                this.daysByType = {
                    bil: bilCurve.data?.data?.days || [],
                    cent: centCurve.data?.data?.days || [],
                };
                if (!this.daysByType[this.source].length) {
                    const other = this.source === "bil" ? "cent" : "bil";
                    if (this.daysByType[other].length) this.source = other;
                }
            } catch (error) {
                this.error = error.response?.data?.error || "加载市场曲线失败";
                this.statusByType = emptyByType();
                this.daysByType = { bil: [], cent: [] };
            } finally {
                this.loading = false;
            }
        },
        async importExcel(file, type, year) {
            this.importing = true;
            try {
                const res = await importRatioFile(year, type, file);
                if (year === this.year) await this.load(year);
                return res.data?.data;
            } finally {
                this.importing = false;
            }
        },
        async removeYear(year, type) {
            this.importing = true;
            try {
                const res = await deleteRatioYear(year, type);
                if (year === this.year) await this.load(year);
                return res.data?.data;
            } finally {
                this.importing = false;
            }
        },
    },
});
