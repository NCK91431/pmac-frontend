<template>
    <div class="annual-trading-page">
        <PageHeader
            title="年度交易辅助"
            subtitle="对比客户每月用电量与成本侧合约电量，模拟逐月买量"
            icon="bi bi-bar-chart-line"
        />

        <CustomerSelectCard
            v-model:selected-ids="store.selectedCustomerIds"
            v-model:signed-status="store.signedStatusFilter"
            :customers="customers"
            :loading="customersLoading"
        />

        <el-card shadow="never" class="section-card">
            <div class="year-bar">
                <span class="toolbar-note">客户用电年份</span>
                <el-select v-model="store.customerYear" style="width: 110px">
                    <el-option
                        v-for="item in usageYearOptions"
                        :key="`c-${item}`"
                        :label="`${item} 年`"
                        :value="item"
                    />
                </el-select>
                <span class="toolbar-note">成本侧年份</span>
                <el-select v-model="store.costYear" style="width: 110px">
                    <el-option
                        v-for="item in costYearOptions"
                        :key="`k-${item}`"
                        :label="`${item} 年`"
                        :value="item"
                    />
                </el-select>
                <el-tag v-if="costHasData === false" type="warning" size="small" effect="light">
                    该年份未导入成本侧电量明细，可到参数配置页导入
                </el-tag>
                <div class="position-setting">
                    <span class="toolbar-note">目标仓位</span>
                    <el-input-number
                        v-model="positionRatio"
                        class="position-input"
                        size="small"
                        :min="0"
                        :max="100"
                        :step="5"
                        :precision="0"
                        controls-position="right"
                    />
                    <span class="toolbar-note">%</span>
                </div>
            </div>

            <div class="chart-wrap">
                <TradingBarChart
                    :labels="labels"
                    :customer-data="customerData"
                    :cost-data="costData"
                    :purchased-data="store.purchasedByMonth"
                    :position-ratio="positionRatio"
                />
                <div v-if="!store.selectedCustomerIds.length" class="chart-empty">请选择售电客户</div>
            </div>
        </el-card>

        <PurchasePanel />
    </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import { useAnnualTradingStore } from "@/store/annualTrading";
import { useSigningConfigStore } from "@/store/signingConfig";
import { getCustomerMonthlySummary, getCostEnergyMonthly, listCustomers, getCustomerUsageYears, getCostEnergyYears } from "./api";
import TradingBarChart from "./components/TradingBarChart.vue";
import CustomerSelectCard from "./components/CustomerSelectCard.vue";
import PurchasePanel from "./components/PurchasePanel.vue";

const store = useAnnualTradingStore();
const configStore = useSigningConfigStore();

const labels = Array.from({ length: 12 }, (_, index) => `${index + 1}月`);
const customers = ref([]);
const customersLoading = ref(false);
const customerData = ref(new Array(12).fill(0));
const costData = ref(new Array(12).fill(0));
const costHasData = ref(true);
const usageYears = ref([]);
const costYears = ref([]);
// 目标仓位百分比，默认 60%
const positionRatio = ref(60);

// 兜底年份：签约参数里的用电年份、电价年份各取前后一年
const fallbackYears = computed(() => {
    const params = configStore.signingParams || {};
    const base = [Number(params.usageYear), Number(params.priceYear)].filter(
        (year) => Number.isInteger(year) && year > 2000
    );
    const set = new Set();
    base.forEach((year) => {
        set.add(year - 1);
        set.add(year);
        set.add(year + 1);
    });
    if (!set.size) {
        const current = new Date().getFullYear();
        return [current - 1, current];
    }
    return [...set].sort((a, b) => a - b);
});

// 年份下拉优先用库里实际有数据的年份
const usageYearOptions = computed(() =>
    usageYears.value.length ? usageYears.value : fallbackYears.value
);
const costYearOptions = computed(() =>
    costYears.value.length ? costYears.value : fallbackYears.value
);

const loadCustomers = async () => {
    customersLoading.value = true;
    try {
        const res = await listCustomers(store.signedStatusFilter);
        const data = res.data?.data || {};
        customers.value = Array.isArray(data.items) ? data.items : [];
    } catch (error) {
        customers.value = [];
        ElMessage.error(error?.response?.data?.error || "加载客户列表失败");
    } finally {
        customersLoading.value = false;
    }
};

const loadCustomerMonthly = async () => {
    if (!store.selectedCustomerIds.length || !store.customerYear) {
        customerData.value = new Array(12).fill(0);
        return;
    }
    try {
        const res = await getCustomerMonthlySummary(store.customerYear, store.selectedCustomerIds);
        const months = res.data?.data?.months;
        customerData.value = Array.isArray(months)
            ? months.map((item) => Number(item.total_mwh || 0))
            : new Array(12).fill(0);
    } catch (error) {
        customerData.value = new Array(12).fill(0);
        ElMessage.error(error?.response?.data?.error || "加载客户月度用电失败");
    }
};

const loadCostMonthly = async () => {
    if (!store.costYear) {
        costData.value = new Array(12).fill(0);
        return;
    }
    try {
        const res = await getCostEnergyMonthly(store.costYear);
        const data = res.data?.data || {};
        costHasData.value = data.has_data !== false;
        costData.value = Array.isArray(data.months)
            ? data.months.map((item) => Number(item.total_mwh || 0))
            : new Array(12).fill(0);
    } catch (error) {
        costData.value = new Array(12).fill(0);
        ElMessage.error(error?.response?.data?.error || "加载成本侧月度电量失败");
    }
};

watch(() => store.signedStatusFilter, loadCustomers);
watch(() => store.customerYear, loadCustomerMonthly);
watch(() => store.selectedCustomerIds, loadCustomerMonthly, { deep: true });
watch(() => store.costYear, loadCostMonthly);

// 年份下拉数据：库里有数据的年份
const loadYears = async () => {
    try {
        const [usageRes, costRes] = await Promise.all([getCustomerUsageYears(), getCostEnergyYears()]);
        usageYears.value = usageRes.data?.data?.years || [];
        costYears.value = costRes.data?.data?.years || [];
    } catch (error) {
        usageYears.value = [];
        costYears.value = [];
    }
};

onMounted(async () => {
    await configStore.loadSigningParams().catch(() => {});
    await loadYears();
    const params = configStore.signingParams || {};
    if (!store.customerYear || !usageYearOptions.value.includes(store.customerYear)) {
        store.customerYear = Number(params.usageYear) || usageYearOptions.value[0];
    }
    if (!store.costYear || !costYearOptions.value.includes(store.costYear)) {
        store.costYear = Number(params.priceYear) || costYearOptions.value[0];
    }
    await Promise.all([loadCustomers(), loadCustomerMonthly(), loadCostMonthly()]);
});
</script>

<style scoped>
.annual-trading-page {
    padding: 20px 24px 48px;
    min-height: inherit;
    background:
        radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
        linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.section-card {
    margin-bottom: 14px;
}

.year-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.toolbar-note {
    font-size: 11.5px;
    color: #64748b;
}

.position-setting {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 6px;
}

.position-input {
    width: 88px;
}

.chart-wrap {
    position: relative;
    margin-top: 12px;
}

.chart-empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: #8a97a5;
    background: rgba(255, 255, 255, 0.72);
    border-radius: 10px;
    pointer-events: none;
}
</style>
