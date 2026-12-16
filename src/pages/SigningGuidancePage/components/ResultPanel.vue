<template>
    <div class="result-panel">
        <div class="result-head">
            <div class="pool-bar">
            <span class="pool-title">
                <i class="bi bi-collection" /> 测算池
            </span>
            <div class="pool-chips">
                <button
                    v-for="group in store.groups"
                    :key="group.id"
                    type="button"
                    class="pool-chip"
                    :class="{ active: store.calcPool.includes(group.id) }"
                    :disabled="
                        store.calculating ||
                        (group.status !== 'locked' && !store.calcPool.includes(group.id))
                    "
                    :title="
                        group.status !== 'locked' && !store.calcPool.includes(group.id)
                            ? '请先锁定配置后再加入测算池'
                            : ''
                    "
                    @click="handleTogglePool(group)"
                >
                    <i
                        :class="
                            store.calcPool.includes(group.id)
                                ? 'bi bi-check-circle-fill'
                                : 'bi bi-circle'
                        "
                    />
                    {{ group.name }}
                    <em>{{ group.status === "locked" ? "锁定" : "草稿" }}</em>
                </button>
                <span v-if="!store.groups.length" class="pool-empty">
                    暂无配置组
                </span>
            </div>
            <div class="pool-op">
                <span class="pool-hint" :title="poolHint">{{ poolHint }}</span>
            </div>
        </div>

        <div class="scope-banner">
            已测算 <b>{{ data.results.length }}</b> 组；已锁定
            <b>{{ store.stats.locked }}</b> 组 / <b>{{ store.stats.lockedCustomers }}</b> 家；
            未配置 <b>{{ store.stats.unmapped }}</b> 家、草稿
            <b>{{ store.stats.draftCustomers }}</b> 家未纳入
        </div>
            <div
                v-if="data.results.length"
                class="result-tabbar"
            >
                <button
                    v-for="tab in RESULT_TABS"
                    :key="tab.name"
                    type="button"
                    :class="{ active: activeTab === tab.name }"
                    :disabled="data.blocked.length > 0"
                    @click="activeTab = tab.name"
                >
                    {{ tab.label }}
                </button>
                <label class="pv-toggle" title="开启时按客户档案的峰谷口径测算；关闭时忽略是否峰谷，统一按无峰谷测算">
                    <span>峰谷因素</span>
                    <el-switch
                        :model-value="store.includePv"
                        size="small"
                        active-text="考虑"
                        inactive-text="不考虑"
                        @update:model-value="handleTogglePv"
                    />
                </label>
            </div>
        </div>

        <el-empty
            v-if="!data.results.length"
            description="锁定配置组后加入测算池，将自动测算"
            :image-size="90"
        />

        <template v-else-if="data.blocked.length">
            <el-alert
                type="error"
                show-icon
                :closable="false"
                title="存在阻断项，暂不展示测算结果"
                class="block-alert"
            >
                <template #default>
                    请补齐非外推月份的客户用电数据与市场电价参数后重新测算。
                </template>
            </el-alert>
            <el-table :data="data.blocked" size="small" max-height="460" class="result-table">
                <el-table-column label="类型" width="76">
                    <template #default="{ row }">
                        <el-tag
                            size="small"
                            :type="row.type === 'customer' ? 'danger' : 'warning'"
                            effect="light"
                        >
                            {{ BLOCK_TYPE[row.type] || "其他" }}
                        </el-tag>
                    </template>
                </el-table-column>
                <el-table-column label="客户" min-width="150">
                    <template #default="{ row }">{{ row.customerName || "—" }}</template>
                </el-table-column>
                <el-table-column label="月份" width="80">
                    <template #default="{ row }">{{ row.month ? `${row.month} 月` : "全局" }}</template>
                </el-table-column>
                <el-table-column label="原因" prop="reason" min-width="180" />
            </el-table>
        </template>

        <template v-else>
            <div class="result-tab-body">
                <div v-if="period.mode === 'month'" class="month-banner">
                    单月模式：零售与成本明细仅展示所选月份；毛利仍按年度口径测算。
                </div>

                <RetailResult
                    v-if="activeTab === 'retail'"
                    :data="data"
                    :period="period"
                />
                <CostResult
                    v-else-if="activeTab === 'cost'"
                    :data="data"
                    :period="period"
                />
                <MarginResult v-else :data="data" :period="period" />
            </div>
        </template>
    </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import RetailResult from "./RetailResult.vue";
import CostResult from "./CostResult.vue";
import MarginResult from "./MarginResult.vue";

defineProps({
    data: { type: Object, required: true },
    period: { type: Object, required: true },
});

const store = useSigningGuidanceStore();
const activeTab = ref("retail");

const formatCalcTime = (ts) =>
    new Date(ts).toLocaleTimeString("zh-CN", { hour12: false });

const poolHint = computed(() => {
    if (store.loading) return "基础数据加载中";
    if (store.monthWeightSourceError) return store.monthWeightSourceError;
    if (!store.calcPool.length) return "锁定配置组后加入测算池";
    if (store.calculating) return "正在测算…";
    if (store.lastCalcAt) {
        return `已选 ${store.calcPool.length} 组 · 上次 ${formatCalcTime(store.lastCalcAt)}`;
    }
    return `已选 ${store.calcPool.length} 组`;
});

const handleTogglePv = (value) => {
    store.setIncludePv(value);
};

const handleTogglePool = async (group) => {
    if (store.calculating) return;
    const res = await store.toggleCalcPool(group.id);
    if (!res.ok) {
        ElMessage.warning(res.message || "测算池操作失败");
        return;
    }
    if (res.added) {
        ElMessage.success(`「${group.name}」已加入测算池并完成测算`);
    } else {
        ElMessage.success(`「${group.name}」已移出测算池，结果已刷新`);
    }
};

const BLOCK_TYPE = { customer: "客户数据", market: "市场电价", param: "市场参数" };

const RESULT_TABS = [
    { name: "retail", label: "零售测算" },
    { name: "cost", label: "成本测算" },
    { name: "margin", label: "毛利测算" },
];
</script>

<style scoped>
.result-panel {
    background: #fff;
    border: 1px solid #dfe7f1;
    border-radius: 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05), 0 8px 24px -12px rgba(15, 23, 42, 0.18);
}
/* 测算池与统计条固定在结果区顶部，结果内容单独滚动 */
.result-head {
    position: sticky;
    top: 0;
    z-index: 5;
    border-radius: 12px 12px 0 0;
    background: #fff;
}
.pool-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 10px;
    padding: 7px 14px;
    border-bottom: 1px solid #eef2f7;
    background: #fbfcfe;
    border-radius: 12px 12px 0 0;
}
.pool-title {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12.5px;
    font-weight: 700;
    color: #1e293b;
    white-space: nowrap;
}
.pool-chips {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}
.pool-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border: 1px solid #dbe4f0;
    border-radius: 999px;
    background: #fff;
    color: #64748b;
    font-size: 11.5px;
    line-height: 1.5;
    white-space: nowrap;
    cursor: pointer;
    transition: all 0.15s;
}
.pool-chip:hover {
    border-color: #9ec0f7;
    color: #2f6fed;
}
.pool-chip:disabled,
.pool-chip:disabled:hover {
    border-color: #e2e8f0;
    color: #94a3b8;
    background: #f8fafc;
    cursor: not-allowed;
    opacity: 0.7;
}
.pool-chip.active {
    border-color: #2f6fed;
    background: #eef4ff;
    color: #1d4ed8;
    font-weight: 600;
}
.pool-chip em {
    font-style: normal;
    font-size: 10px;
    font-weight: 400;
    opacity: 0.65;
}
.pool-op {
    display: flex;
    align-items: center;
    gap: 8px;
}
.pool-hint {
    max-width: 150px;
    overflow: hidden;
    font-size: 11.5px;
    color: #94a3b8;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.pool-empty {
    font-size: 11.5px;
    color: #94a3b8;
}
.scope-banner {
    margin: 6px 14px 4px;
    padding: 5px 10px;
    border: 1px solid #d6e4ff;
    border-radius: 7px;
    background: #f4f8ff;
    color: #1e3a8a;
    font-size: 11px;
    line-height: 1.5;
}
.scope-banner b {
    font-weight: 700;
}
.block-alert {
    margin: 14px 18px;
}
.month-banner {
    margin: 0 0 10px;
    padding: 8px 12px;
    border: 1px solid #f3d9a8;
    border-radius: 8px;
    background: #fff7e8;
    color: #8a5a10;
    font-size: 12px;
}
.result-tabbar {
    display: flex;
    align-items: center;
    gap: 22px;
    padding: 0 18px;
    border-bottom: 1px solid #eef2f7;
    background: #fff;
}
.pv-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
    padding: 4px 0;
    font-size: 12px;
    color: #475569;
    white-space: nowrap;
    cursor: pointer;
}
.result-tabbar button:disabled {
    color: #cbd5e1;
    cursor: not-allowed;
}
.result-tabbar button {
    padding: 8px 0 7px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: #475569;
    font-size: 13px;
    cursor: pointer;
    transition: color 0.15s;
}
.result-tabbar button:hover {
    color: #2f6fed;
}
.result-tabbar button.active {
    border-bottom-color: #2f6fed;
    color: #2f6fed;
    font-weight: 600;
}
.result-tab-body {
    padding: 14px 18px 18px;
}
.result-table {
    margin: 14px 18px;
    --el-table-header-bg-color: #f7f9fc;
    --el-table-header-text-color: #5b6675;
    --el-table-border-color: #eef2f7;
    --el-table-text-color: #374151;
    font-size: 12px;
}
</style>
