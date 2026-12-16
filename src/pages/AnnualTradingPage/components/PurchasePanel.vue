<template>
    <el-card shadow="never" class="section-card">
        <template #header>
            <div class="card-head">
                <span class="card-title">买量模拟</span>
                <el-tag type="warning" size="small" effect="light">
                    本次累计购买 {{ totalPurchased.toFixed(3) }} MWh
                </el-tag>
                <span class="card-desc">仅本页生效，刷新即重置，不影响数据库</span>
                <el-button
                    class="reset-btn"
                    size="small"
                    type="danger"
                    plain
                    :disabled="!totalPurchased"
                    @click="handleReset"
                >
                    重置全部购买
                </el-button>
            </div>
        </template>

        <div class="purchase-grid">
            <div v-for="month in 12" :key="month" class="purchase-card">
                <div class="row-main">
                    <span class="month-label">{{ month }}<i>月</i></span>
                    <el-input-number
                        v-model="inputs[month - 1]"
                        :min="0"
                        :step="10"
                        :precision="3"
                        controls-position="right"
                        class="amount-input"
                    />
                    <el-button class="buy-btn" @click="handlePurchase(month)">购买</el-button>
                </div>
                <div class="row-sub">
                    <el-button
                        class="undo-btn"
                        link
                        :disabled="!store.purchaseRecords[month - 1].length"
                        @click="store.undoLastPurchase(month)"
                    >
                        撤销上次
                    </el-button>
                    <el-popover placement="top" :width="240" trigger="hover">
                        <template #reference>
                            <span class="record-chip">记录 {{ store.purchaseRecords[month - 1].length }} 条</span>
                        </template>
                        <div class="record-list">
                            <div v-if="!store.purchaseRecords[month - 1].length" class="record-empty">暂无购买记录</div>
                            <div
                                v-for="(record, index) in [...store.purchaseRecords[month - 1]].reverse()"
                                :key="`${record.time}-${index}`"
                                class="record-item"
                            >
                                <span class="record-time">{{ record.time }}</span>
                                <b>{{ record.value.toFixed(3) }} MWh</b>
                            </div>
                        </div>
                    </el-popover>
                    <span class="purchased-chip">已购 {{ store.monthPurchased(month).toFixed(3) }} MWh</span>
                </div>
            </div>
        </div>
    </el-card>
</template>

<script setup>
import { computed, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useAnnualTradingStore } from "@/store/annualTrading";

const store = useAnnualTradingStore();
// 12 个输入框，只是待提交的买量草稿，购买后归零
const inputs = ref(Array.from({ length: 12 }, () => 0));

const totalPurchased = computed(() => store.purchasedByMonth.reduce((sum, value) => sum + value, 0));

function handlePurchase(month) {
    const amount = Number(inputs.value[month - 1]);
    if (!Number.isFinite(amount) || amount <= 0) {
        ElMessage.warning("请输入大于 0 的买量");
        return;
    }
    store.addPurchase(month, amount);
    // 购买后输入框归零，便于连续录入下一笔
    inputs.value[month - 1] = 0;
    ElMessage.success(`${month}月已购买 ${amount.toFixed(3)} MWh`);
}

async function handleReset() {
    try {
        await ElMessageBox.confirm("确认清空 12 个月的全部购买记录？", "重置全部购买", {
            type: "warning",
            confirmButtonText: "重置",
            cancelButtonText: "取消",
        });
    } catch {
        return;
    }
    store.resetPurchases();
    ElMessage.success("已重置全部购买");
}
</script>

<style scoped>
.card-head {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
}

.card-title {
    font-size: 15.5px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: 0.3px;
}

.card-head :deep(.el-tag) {
    border: none;
    border-radius: 999px;
    padding: 0 11px;
    font-weight: 600;
    color: #b45309;
    background: #fff7e6;
}

.card-desc {
    font-size: 12px;
    color: #94a3b8;
}

.reset-btn {
    margin-left: auto;
    border-radius: 9px;
}

.purchase-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
}

.purchase-card {
    padding: 13px 14px 11px;
    border-radius: 14px;
    background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%);
    border: 1px solid #e8eef6;
    transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.purchase-card:hover {
    border-color: #cfdcff;
    box-shadow: 0 10px 24px rgba(61, 90, 254, 0.1);
    transform: translateY(-1px);
}

.row-main {
    display: flex;
    align-items: center;
    gap: 10px;
}

.month-label {
    min-width: 52px;
    font-size: 25px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.6px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    background: linear-gradient(135deg, #3d5afe 0%, #7b96ff 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    color: #3d5afe;
}

.month-label i {
    font-style: normal;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0;
    color: #94a3b8;
    -webkit-text-fill-color: #94a3b8;
    margin-left: 3px;
}

.amount-input {
    flex: 1;
    min-width: 88px;
}

.amount-input :deep(.el-input__wrapper) {
    border-radius: 9px;
    box-shadow: 0 0 0 1px #e6ecf5 inset;
    background: #fbfdff;
    transition: box-shadow 0.18s ease;
}

.amount-input :deep(.el-input__wrapper:hover) {
    box-shadow: 0 0 0 1px #c7d7ff inset;
}

.amount-input :deep(.el-input__wrapper.is-focus) {
    box-shadow: 0 0 0 1px #3d5afe inset;
}

.amount-input :deep(.el-input__inner) {
    font-weight: 600;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
}

.buy-btn.el-button {
    border: none;
    border-radius: 9px;
    font-weight: 600;
    color: #ffffff;
    background-color: transparent;
    background-image: linear-gradient(135deg, #7b96ff 0%, #3d5afe 100%);
    box-shadow: 0 4px 12px rgba(61, 90, 254, 0.28);
    --el-button-hover-bg-color: transparent;
    --el-button-hover-text-color: #ffffff;
    --el-button-hover-border-color: transparent;
    --el-button-active-bg-color: transparent;
}

.buy-btn.el-button:hover {
    background-image: linear-gradient(135deg, #8ea6ff 0%, #4c67ff 100%);
    box-shadow: 0 6px 16px rgba(61, 90, 254, 0.36);
}

.row-sub {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 10px;
}

.undo-btn.el-button {
    padding: 0;
    font-size: 12.5px;
    color: #64748b;
}

.undo-btn.el-button:hover {
    color: #f43f5e;
}

.record-chip {
    font-size: 12px;
    color: #475569;
    background: #f1f5fb;
    border: 1px solid #e2e8f2;
    border-radius: 999px;
    padding: 2px 9px;
    line-height: 1.5;
    cursor: default;
    white-space: nowrap;
}

.purchased-chip {
    margin-left: auto;
    font-size: 12px;
    font-weight: 600;
    color: #b45309;
    background: #fff7e6;
    border: 1px solid #ffe4b8;
    border-radius: 999px;
    padding: 2px 9px;
    line-height: 1.5;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.record-item {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
    line-height: 1.9;
    color: #334155;
}

.record-time {
    color: #8a97a5;
}

.record-empty {
    font-size: 12px;
    color: #9aa5b5;
}

@media (max-width: 1100px) {
    .purchase-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 760px) {
    .purchase-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
