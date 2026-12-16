/* 年度交易辅助：页面级状态，刷新即重置，不落库 */
import { defineStore } from "pinia";

function pad(value) {
    return String(value).padStart(2, "0");
}

function formatNow() {
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
        `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export const useAnnualTradingStore = defineStore("annualTrading", {
    state: () => ({
        customerYear: null,
        costYear: null,
        signedStatusFilter: "",
        selectedCustomerIds: [],
        // 12 个月，每项是该月购买记录：[{ value: 数值 MWh, time: 时间字符串 }]
        purchaseRecords: Array.from({ length: 12 }, () => []),
    }),
    getters: {
        // 某月累计已购
        monthPurchased: (state) => (month) =>
            state.purchaseRecords[month - 1].reduce((sum, item) => sum + item.value, 0),
        // 12 个月的累计已购数组，供图表直接使用
        purchasedByMonth: (state) =>
            state.purchaseRecords.map((list) =>
                Number(list.reduce((sum, item) => sum + item.value, 0).toFixed(2))
            ),
    },
    actions: {
        addPurchase(month, value) {
            const amount = Number(value);
            if (!Number.isFinite(amount) || amount <= 0) return;
            this.purchaseRecords[month - 1].push({ value: amount, time: formatNow() });
        },
        undoLastPurchase(month) {
            this.purchaseRecords[month - 1].pop();
        },
        resetPurchases() {
            this.purchaseRecords = Array.from({ length: 12 }, () => []);
        },
    },
});
