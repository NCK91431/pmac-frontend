<template>
    <div class="signing-page" :style="pageStyle">
        <PageHeader
            title="签约指导"
            :subtitle="`依据 ${store.year || '—'} 年数据测算 ${nextYear || '—'} 年签约方案`"
            icon="bi bi-calendar2-check"
        />

        <el-alert
            v-if="store.loadError"
            :title="store.loadError"
            type="error"
            show-icon
            :closable="false"
            class="load-alert"
        />

        <el-alert
            v-if="store.monthWeightSourceError"
            :title="store.monthWeightSourceError"
            type="error"
            show-icon
            :closable="false"
            class="load-alert"
        />

        <div v-loading="store.loading" class="layout">
            <div class="left-col">
                <div class="toolbar-card">
                    <div class="toolbar">
                        <div class="field">
                            <label>测算周期</label>
                            <el-radio-group v-model="store.period.mode" size="small">
                                <el-radio-button value="year">全年</el-radio-button>
                                <el-radio-button value="month">单月</el-radio-button>
                            </el-radio-group>
                        </div>
                        <div class="field">
                            <label>测算月份</label>
                            <el-select
                                v-model="store.period.month"
                                size="small"
                                :disabled="store.period.mode === 'year'"
                                style="width: 140px"
                            >
                                <el-option
                                    v-for="m in 12"
                                    :key="m"
                                    :label="`${store.year || ''}-${String(m).padStart(2, '0')}`"
                                    :value="m"
                                />
                            </el-select>
                        </div>
                        <span class="toolbar-hint">
                            {{
                                store.period.mode === "year"
                                    ? `全年为 ${store.year || "—"}-01 ~ ${store.year || "—"}-12`
                                    : "仅展示所选月份明细"
                            }}
                        </span>
                    </div>
                </div>

                <CustomerPool />

                <!-- 全局折叠：蓝色虚线分隔，中间为图标+文字 -->
                <div v-if="store.groups.length" class="all-toggle-row">
                    <span class="all-toggle-line" />
                    <span
                        class="all-toggle-ctrl"
                        role="button"
                        tabindex="0"
                        :title="allGroupsCollapsed ? '展开全部配置' : '收起全部配置'"
                        @click="toggleAllGroups"
                        @keydown.enter.prevent="toggleAllGroups"
                        @keydown.space.prevent="toggleAllGroups"
                    >
                        <i :class="allGroupsCollapsed ? 'bi bi-arrows-expand' : 'bi bi-arrows-collapse'" />
                        {{ allGroupsCollapsed ? "展开全部配置" : "收起全部配置" }}
                    </span>
                    <span class="all-toggle-line" />
                </div>

                <ConfigGroupCard
                    v-for="(group, index) in store.groups"
                    :key="group.id"
                    :group="group"
                    :index="index"
                    :result="resultMap[group.id] || null"
                    :in-pool="store.calcPool.includes(group.id)"
                />

                <div v-if="!store.groups.length" class="groups-empty">
                    尚未创建配置组：请勾选客户后点击「对所选客户进行配置」。
                </div>
            </div>

            <div class="right-col">
                <ResultPanel :data="resultData" :period="store.period" />
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, inject, onMounted, ref } from "vue";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import CustomerPool from "./components/CustomerPool.vue";
import ConfigGroupCard from "./components/ConfigGroupCard.vue";
import ResultPanel from "./components/ResultPanel.vue";
import PageHeader from "@/components/PageHeader.vue";

const store = useSigningGuidanceStore();
const resultData = computed(() => store.calcData);
const resultMap = computed(() => {
    const map = {};
    (resultData.value.results || []).forEach((item) => {
        map[item.groupId] = item;
    });
    return map;
});
const nextYear = computed(() => (store.year ? store.year + 1 : null));

// 全部配置组都收起时，按钮切换为「一键展开」
const allGroupsCollapsed = computed(
    () => store.groups.length > 0 && store.groups.every((g) => Boolean(g.collapsed))
);
const toggleAllGroups = () => {
    const target = !allGroupsCollapsed.value;
    store.groups.forEach((g) => {
        g.collapsed = target;
    });
};

// 顶栏是 fixed 布局，页面高度需扣掉顶栏，才能让左侧独立滚动、右侧固定
const headerHeight = inject("headerHeight", ref(0));
const pageStyle = computed(() => ({
    height: `calc(100vh - ${Number(headerHeight.value) || 0}px)`,
}));

onMounted(async () => {
    store.initPersistence();
    await store.loadBase();
    // 基础数据可能来自旧缓存（如月权重是在页面打开后补传的），年度均价无效时强制重算一次
    if (!Number.isFinite(Number(store.annualSettle?.value))) {
        store.refreshAnnualSettle();
    }
});
</script>

<style scoped>
.signing-page {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 20px 24px 0;
    background:
        radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
        linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}
.load-alert {
    flex: none;
    margin-bottom: 14px;
}
.layout {
    display: grid;
    flex: 1;
    min-height: 0;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 16px;
    align-items: stretch;
}
.left-col,
.right-col {
    min-width: 0;
    min-height: 0;
}
/* 左栏独立上下滚动 */
.left-col {
    overflow-y: auto;
    padding-right: 6px;
    padding-bottom: 24px;
}
/* 右栏固定，不随左栏滚动 */
.right-col {
    overflow-y: auto;
    padding-bottom: 24px;
}
.left-col::-webkit-scrollbar,
.right-col::-webkit-scrollbar {
    width: 6px;
}
.left-col::-webkit-scrollbar-thumb,
.right-col::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: #cbd5e1;
}
.toolbar-card {
    background: #fff;
    border: 1px solid #dfe7f1;
    border-radius: 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05), 0 8px 24px -12px rgba(15, 23, 42, 0.18);
    padding: 14px 18px;
    margin-bottom: 16px;
}
.toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 18px;
}
.field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.field > label {
    font-size: 12.5px;
    font-weight: 600;
    color: #334155;
}
.toolbar-hint {
    padding-bottom: 6px;
    font-size: 11.5px;
    color: #8b95a5;
}
.all-toggle-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 12px 0 14px;
}
.all-toggle-line {
    flex: 1;
    border-top: 1px dashed #9ec0f7;
}
.all-toggle-ctrl {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 6px;
    border-radius: 6px;
    color: #2f6fed;
    font-size: 12px;
    line-height: 1;
    cursor: pointer;
    user-select: none;
    transition: color 0.15s, background 0.15s;
}
.all-toggle-ctrl:hover {
    color: #1d4ed8;
    background: #f0f6ff;
}
.groups-empty {
    padding: 22px;
    border: 1px dashed #dbe4f0;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.6);
    color: #8b95a5;
    font-size: 12.5px;
    text-align: center;
}
@media (max-width: 1100px) {
    .signing-page {
        height: auto !important;
        overflow: visible;
        padding-bottom: 48px;
    }
    .layout {
        display: block;
    }
    .left-col,
    .right-col {
        overflow: visible;
        padding-right: 0;
        padding-bottom: 0;
    }
}
</style>
