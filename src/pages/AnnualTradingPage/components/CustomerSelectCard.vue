<template>
    <el-card shadow="never" class="section-card">
        <template #header>
            <div class="card-head">
                <span class="card-title">选择售电客户</span>
                <el-tag type="info" size="small" effect="light">已选 {{ selectedIds.length }} 位</el-tag>
                <span class="card-desc">按签约状态过滤后勾选，切换状态不会清空已勾选</span>
            </div>
        </template>

        <div class="toolbar">
            <span class="toolbar-note">签约状态</span>
            <el-select
                :model-value="signedStatus"
                style="width: 130px"
                size="small"
                @update:model-value="(value) => emit('update:signedStatus', value)"
            >
                <el-option label="全部" value="" />
                <el-option
                    v-for="item in SIGNED_STATUS_OPTIONS"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                />
            </el-select>
            <el-button size="small" @click="handleSelectAll">全选当前列表</el-button>
            <el-button size="small" :disabled="!selectedIds.length" @click="emit('update:selectedIds', [])">
                清空勾选
            </el-button>
            <span class="toolbar-note">共 {{ customers.length }} 位客户</span>
        </div>

        <div v-loading="loading" class="customer-scroll">
            <div v-if="!customers.length" class="customer-empty">没有符合条件的客户</div>
            <template v-else>
                <div v-for="group in groups" :key="group.key" class="customer-group">
                    <div class="group-title">
                        <span class="group-dot" :style="{ background: group.color }" />
                        <span class="group-name">{{ group.label }}</span>
                        <span class="group-count">{{ group.items.length }}</span>
                    </div>
                    <div class="customer-grid">
                        <div
                            v-for="row in group.items"
                            :key="row.id"
                            class="customer-item"
                            :class="{ active: selectedIds.includes(row.id) }"
                            :title="`${row.customer_name}（${row.customer_code}）`"
                            @click="toggle(row.id, !selectedIds.includes(row.id))"
                        >
                            <el-checkbox
                                class="customer-check"
                                size="small"
                                :model-value="selectedIds.includes(row.id)"
                                @click.stop
                                @change="(checked) => toggle(row.id, checked)"
                            />
                            <div class="customer-body">
                                <div class="customer-name">{{ row.customer_name }}</div>
                                <div class="customer-meta">
                                    <span class="customer-code">{{ row.customer_code }}</span>
                                    <span class="customer-type">{{ USER_TYPE_LABELS[row.user_type] || row.user_type }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </template>
        </div>
    </el-card>
</template>

<script setup>
import { computed } from "vue";
import { SIGNED_STATUS_OPTIONS, USER_TYPE_LABELS } from "@/pages/RetailCustomerPage/api";

const props = defineProps({
    customers: { type: Array, default: () => [] },
    selectedIds: { type: Array, default: () => [] },
    signedStatus: { type: String, default: "" },
    loading: { type: Boolean, default: false },
});
const emit = defineEmits(["update:selectedIds", "update:signedStatus"]);

// 分组顺序：待签约 → 已签约 → 未签约
const GROUP_CONFIG = [
    { key: "pending", label: "待签约", color: "#f59e0b" },
    { key: "signed", label: "已签约", color: "#10b981" },
    { key: "unsigned", label: "未签约", color: "#94a3b8" },
];

const groups = computed(() => {
    const buckets = new Map(GROUP_CONFIG.map((item) => [item.key, { ...item, items: [] }]));
    props.customers.forEach((row) => {
        const bucket = buckets.get(row.signed_status) || buckets.get("unsigned");
        bucket.items.push(row);
    });
    return GROUP_CONFIG.map((item) => buckets.get(item.key)).filter((item) => item.items.length);
});

function toggle(id, checked) {
    const next = new Set(props.selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    emit("update:selectedIds", [...next]);
}

function handleSelectAll() {
    const next = new Set(props.selectedIds);
    props.customers.forEach((row) => next.add(row.id));
    emit("update:selectedIds", [...next]);
}
</script>

<style scoped>
.card-head {
    display: flex;
    align-items: center;
    gap: 10px;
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
}

.card-desc {
    font-size: 12px;
    color: #94a3b8;
}

.toolbar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 10px;
}

.toolbar-note {
    font-size: 12px;
    color: #64748b;
}

.toolbar :deep(.el-button) {
    border-radius: 9px;
}

.customer-scroll {
    max-height: 300px;
    overflow-y: auto;
    padding-right: 6px;
}

.customer-scroll::-webkit-scrollbar {
    width: 6px;
}

.customer-scroll::-webkit-scrollbar-thumb {
    background: #dbe4f0;
    border-radius: 999px;
}

.customer-scroll::-webkit-scrollbar-thumb:hover {
    background: #c3d0e3;
}

.customer-group + .customer-group {
    margin-top: 12px;
}

.group-title {
    display: flex;
    align-items: center;
    gap: 7px;
    margin-bottom: 7px;
}

.group-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
}

.group-name {
    font-size: 12.5px;
    font-weight: 700;
    color: #475569;
}

.group-count {
    font-size: 11px;
    color: #94a3b8;
    background: #f1f5fb;
    border-radius: 999px;
    padding: 1px 7px;
    font-variant-numeric: tabular-nums;
}

.customer-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 8px;
}

.customer-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 10px;
    border: 1px solid #e8eef6;
    background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
    cursor: pointer;
    transition: border-color 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
}

.customer-item:hover {
    border-color: #cfdcff;
    box-shadow: 0 5px 14px rgba(61, 90, 254, 0.08);
}

.customer-item.active {
    border-color: #3d5afe;
    background: linear-gradient(180deg, #f5f8ff 0%, #ecf2ff 100%);
    box-shadow: 0 5px 14px rgba(61, 90, 254, 0.14);
}

.customer-check {
    flex: none;
    height: auto;
    margin-right: 0;
}

.customer-body {
    flex: 1;
    min-width: 0;
}

.customer-name {
    font-size: 12.5px;
    font-weight: 600;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.customer-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 2px;
    min-width: 0;
}

.customer-code {
    font-size: 11px;
    color: #94a3b8;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.customer-type {
    margin-left: auto;
    flex: none;
    font-size: 11px;
    color: #94a3b8;
}

.customer-empty {
    padding: 26px 0;
    text-align: center;
    font-size: 12.5px;
    color: #9aa5b5;
}

@media (max-width: 1500px) {
    .customer-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}

@media (max-width: 1040px) {
    .customer-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}

@media (max-width: 760px) {
    .customer-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
