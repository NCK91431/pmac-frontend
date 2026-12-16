import { defineStore } from "pinia";
import { getMonthlyPriceRange, importMonthlyPriceFile } from "@/pages/MonthlyPricePage/api";
import {
    buildPriceKpis,
    buildDetailRows,
    MONTHLY_PRICE_SERIES,
    monthKey,
    monthLabel,
} from "@/utils/monthlyPriceForecast";

function toViewMonth(row) {
    return {
        ...row,
        key: monthKey(row.year, row.month),
        extNote: row.ext_note || "",
        extFields: row.ext_fields || [],
    };
}

export const useMonthlyPriceStore = defineStore("monthlyPrice", {
    state: () => ({
        viewMonths: [],
        rawMonths: [],
        loading: false,
        importing: false,
        error: "",
    }),
    getters: {
        hasData: (state) => state.viewMonths.length > 0,
        months: (state) => state.viewMonths,
        kpis() {
            return buildPriceKpis(this.months);
        },
        detailRows() {
            return buildDetailRows(this.months);
        },
        monthLabels() {
            return this.months.map((item) => {
                const label = monthLabel(item.year, item.month);
                return item.ext ? `*${label}` : label;
            });
        },
        extStartIndex() {
            return this.months.findIndex((item) => item.ext);
        },
        chartSeries() {
            return MONTHLY_PRICE_SERIES.map((series) => ({
                name: series.label,
                color: series.color,
                data: this.months.map((item) => item[series.key]),
            }));
        },
        actualCount: (state) => state.rawMonths.length,
    },
    actions: {
        async load() {
            this.loading = true;
            this.error = "";
            try {
                const res = await getMonthlyPriceRange();
                const rows = (res.data?.data?.months || []).filter(
                    (item) => item.source !== "missing"
                );
                this.viewMonths = rows.map(toViewMonth);
                this.rawMonths = this.viewMonths
                    .filter((item) => item.source === "actual" || item.source === "mixed")
                    .map((item) => {
                        if (item.source !== "mixed") return { ...item };
                        const raw = { ...item };
                        for (const field of item.extFields) raw[field] = null;
                        return raw;
                    });
            } catch (error) {
                this.error = error.response?.data?.error || "加载月度电价失败";
                this.viewMonths = [];
                this.rawMonths = [];
            } finally {
                this.loading = false;
            }
        },
        async importExcel(file) {
            this.importing = true;
            try {
                const res = await importMonthlyPriceFile(file);
                await this.load();
                return res.data?.data;
            } finally {
                this.importing = false;
            }
        },
    },
});
