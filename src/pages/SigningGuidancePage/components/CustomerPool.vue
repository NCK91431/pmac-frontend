<template>
    <div class="pool">
        <div class="pool-head">
            <span class="pool-title">测算客户</span>
            <span class="pool-note">一个客户只能属于一个配置组，已配置客户不可重复选择</span>
            <el-input
                v-model="keyword"
                class="cust-search"
                size="small"
                clearable
                placeholder="搜索客户名称 / 编码"
            >
                <template #prefix>
                    <i class="bi bi-search" />
                </template>
            </el-input>
        </div>

        <div class="pool-actions">
            <div class="view-switch">
                <span class="view-label">选择显示方式：</span>
                <div class="view-seg">
                    <button
                        type="button"
                        class="seg-btn"
                        :class="{ active: viewMode === 'type' }"
                        @click="viewMode = 'type'"
                    >
                        <i class="bi bi-grid-3x3-gap" />
                        按类型
                    </button>
                    <button
                        type="button"
                        class="seg-btn"
                        :class="{ active: viewMode === 'group' }"
                        @click="viewMode = 'group'"
                    >
                        <i class="bi bi-diagram-3" />
                        按配置组
                    </button>
                    <button
                        type="button"
                        class="seg-btn"
                        :class="{ active: viewMode === 'signed' }"
                        @click="viewMode = 'signed'"
                    >
                        <i class="bi bi-patch-check" />
                        按签约状态
                    </button>
                </div>
            </div>
            <span class="sel-count">已选 <b>{{ store.selection.length }}</b> 家</span>
            <el-button
                type="primary"
                size="small"
                :disabled="store.selection.length === 0"
                @click="handleCreateGroup"
            >
                对所选客户进行配置（{{ store.selection.length }}）
            </el-button>
        </div>

        <div v-if="store.customers.length" class="section-list">
            <section v-for="sec in sections" :key="sec.key" class="cust-section">
                <div
                    class="sec-head"
                    role="button"
                    tabindex="0"
                    @click="toggleSection(sec.key)"
                    @keydown.enter.prevent="toggleSection(sec.key)"
                    @keydown.space.prevent="toggleSection(sec.key)"
                >
                    <span class="sec-dot" :style="{ background: sectionColor(sec) }" />
                    <span class="sec-title">{{ sec.title }}</span>
                    <span class="sec-meta">
                        {{ sec.count }} 家
                        <template v-if="sec.selected"> · 已选 {{ sec.selected }}</template>
                    </span>
                    <button
                        type="button"
                        class="sec-select"
                        :disabled="!selectableCustomers(sec).length"
                        :title="
                            selectableCustomers(sec).length
                                ? ''
                                : '该区域客户已全部分组，无可选客户'
                        "
                        @click.stop="toggleSelectSection(sec)"
                    >
                        {{ allSectionSelected(sec) ? "取消" : "全选" }}
                    </button>
                    <span v-if="sec.kind === 'group'" class="sec-status" :class="sec.status">
                        {{ sec.status === "locked" ? "已锁定" : "草稿" }}
                    </span>
                    <span class="sec-line" />
                    <i
                        class="sec-arrow bi"
                        :class="isSectionCollapsed(sec.key) ? 'bi-chevron-down' : 'bi-chevron-up'"
                    />
                </div>

                <div v-show="!isSectionCollapsed(sec.key)" class="cust-grid">
                    <div
                        v-for="c in sec.customers"
                        :key="c.id"
                        class="cust-card"
                        :class="cardClass(c)"
                        :style="cardStyle(c)"
                        @click="handleCardClick(c)"
                    >
                        <span class="cust-tag" :class="tagClass(c)" :style="tagStyle(c)">
                            {{ tagText(c) }}
                        </span>
                        <div class="cust-top">
                            <span
                                v-if="!groupOf(c.id)"
                                class="cb"
                                :class="{ checked: isSelected(c.id) }"
                            />
                            <span
                                v-else
                                class="dot-mark"
                                :style="{ background: groupColor(store.groupIndexMap[groupOf(c.id).id]) }"
                            />
                            <div class="cust-main">
                                <div class="cust-name">{{ c.name }}</div>
                                <div class="cust-code">
                                    {{ c.code }}<template v-if="viewMode === 'group'"> · {{ typeLabel(c.type) }}</template>
                                </div>
                            </div>
                        </div>

                        <div class="cust-meta">
                            <span class="pill sign" :class="`sign-${signedOf(c)}`">
                                {{ signedLabel(c) }}
                            </span>
                            <span class="pill q">{{ annualQ(c) }} MWh</span>
                            <span v-if="store.missingDays(c) > 0" class="pill miss">
                                缺 {{ store.missingDays(c) }} 天
                            </span>
                            <span v-else class="pill ok">数据完整</span>
                        </div>

                        <div v-if="!groupOf(c.id)" class="cust-foot" @click.stop>
                            <el-dropdown
                                v-if="draftGroups.length && !isSelected(c.id)"
                                trigger="click"
                                placement="bottom-end"
                                @command="(gid) => handleAssign(c.id, gid)"
                            >
                                <el-button size="small" class="assign-btn">分配到 ▾</el-button>
                                <template #dropdown>
                                    <el-dropdown-menu>
                                        <el-dropdown-item
                                            v-for="g in draftGroups"
                                            :key="g.id"
                                            :command="g.id"
                                        >
                                            <span
                                                class="am-dot"
                                                :style="{ background: groupColor(store.groupIndexMap[g.id]) }"
                                            />
                                            <span class="am-name">{{ g.name }}</span>
                                            <span class="am-count">{{ g.members.length }} 家</span>
                                        </el-dropdown-item>
                                    </el-dropdown-menu>
                                </template>
                            </el-dropdown>
                            <span
                                v-else
                                :title="
                                    isSelected(c.id)
                                        ? '已勾选，请使用下方批量操作'
                                        : ''
                                "
                            >
                                <el-button
                                    size="small"
                                    class="assign-btn"
                                    :disabled="isSelected(c.id)"
                                    @click="notifyNoDraftGroup"
                                >
                                    分配到 ▾
                                </el-button>
                            </span>
                        </div>
                    </div>
                </div>

                <div v-if="sec.kind === 'ungrouped' && !sec.count" class="section-empty">
                    全部客户已分组
                </div>
            </section>
            <div v-if="!sections.length" class="section-empty">
                {{ keyword.trim() ? `未找到匹配「${keyword.trim()}」的客户` : "暂无客户数据" }}
            </div>
        </div>
        <el-empty v-else description="暂无客户数据" :image-size="70" />
    </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useSigningGuidanceStore, groupColor } from "@/store/signingGuidance";

const store = useSigningGuidanceStore();
// type：按客户类型分区；group：按配置组（含未分组）分区；signed：按签约状态分区
const viewMode = ref("type");
const collapsedSections = ref({});
const keyword = ref("");

// 搜索过滤：按客户名称 / 编码匹配，未匹配的客户不展示
const visibleCustomers = computed(() => {
    const kw = keyword.value.trim().toLowerCase();
    if (!kw) return store.customers;
    return store.customers.filter((c) =>
        [c.name, c.code].some((value) => String(value || "").toLowerCase().includes(kw))
    );
});

// 固定展示顺序：医院 → 工商业 → 制造业 → 充电桩 → 其他
const TYPE_ORDER = ["hospital", "commercial", "manufacturing", "charging_station", "other"];
const TYPE_LABELS = {
    hospital: "医院",
    charging_station: "充电桩",
    commercial: "工商业",
    manufacturing: "制造业",
    other: "其他",
};
const TYPE_COLORS = {
    hospital: "#ef6c6c",
    commercial: "#2f6fed",
    manufacturing: "#8b5cf6",
    charging_station: "#10b981",
    other: "#94a3b8",
};

const typeLabel = (type) => TYPE_LABELS[type] || "其他";

// 签约状态：顺序与配色沿用售电客户档案口径（已签约绿、待签约橙、未签约灰）
const SIGNED_ORDER = [
    { key: "signed", label: "已签约", color: "#10b981" },
    { key: "unsigned", label: "未签约", color: "#94a3b8" },
    { key: "pending", label: "待签约", color: "#f59e0b" },
];
const SIGNED_LABELS = SIGNED_ORDER.reduce((acc, item) => {
    acc[item.key] = item.label;
    return acc;
}, {});
const signedOf = (c) => (SIGNED_LABELS[c.signed_status] ? c.signed_status : "unsigned");
const signedLabel = (c) => SIGNED_LABELS[signedOf(c)];

const isSectionCollapsed = (key) => Boolean(collapsedSections.value[key]);
const toggleSection = (key) => {
    collapsedSections.value[key] = !collapsedSections.value[key];
};

const draftGroups = computed(() => store.groups.filter((g) => g.status === "draft"));

const groupOf = (cid) => {
    const gid = store.customerGroupMap[cid];
    return gid ? store.groups.find((g) => g.id === gid) : null;
};

const isSelected = (cid) => store.selection.includes(cid);

const annualQ = (c) => (Number(c.annual_q) || 0).toFixed(1);

const customersOfGroup = (gid) =>
    visibleCustomers.value.filter((c) => store.customerGroupMap[c.id] === gid);

const sections = computed(() => {
    const listAll = visibleCustomers.value;
    if (viewMode.value === "type") {
        return TYPE_ORDER.map((type) => {
            const list = listAll.filter((c) => (c.type || "other") === type);
            return {
                key: `type-${type}`,
                kind: "type",
                type,
                title: typeLabel(type),
                customers: list,
                count: list.length,
                selected: list.filter((c) => isSelected(c.id)).length,
            };
        }).filter((sec) => sec.count > 0);
    }

    if (viewMode.value === "signed") {
        return SIGNED_ORDER.map((item) => {
            const list = listAll.filter((c) => signedOf(c) === item.key);
            return {
                key: `signed-${item.key}`,
                kind: "signed",
                signed: item.key,
                title: item.label,
                customers: list,
                count: list.length,
                selected: list.filter((c) => isSelected(c.id)).length,
            };
        }).filter((sec) => sec.count > 0);
    }

    const groupSections = store.groups
        .map((g) => {
            const list = customersOfGroup(g.id);
            return {
                key: `group-${g.id}`,
                kind: "group",
                group: g,
                status: g.status,
                title: `配置组 ${store.groupIndexMap[g.id] + 1}`,
                customers: list,
                count: list.length,
                selected: list.filter((c) => isSelected(c.id)).length,
            };
        })
        .filter((sec) => sec.count > 0);

    const ungrouped = listAll.filter((c) => !store.customerGroupMap[c.id]);
    // 无搜索词时保留「未分组」空分区提示；搜索时只展示有匹配结果的分区
    if (ungrouped.length || !keyword.value.trim()) {
        groupSections.push({
            key: "ungrouped",
            kind: "ungrouped",
            title: "未分组",
            customers: ungrouped,
            count: ungrouped.length,
            selected: ungrouped.filter((c) => isSelected(c.id)).length,
        });
    }
    return groupSections;
});

const sectionColor = (sec) => {
    if (sec.kind === "type") return TYPE_COLORS[sec.type] || TYPE_COLORS.other;
    if (sec.kind === "signed") {
        return SIGNED_ORDER.find((item) => item.key === sec.signed)?.color || "#94a3b8";
    }
    if (sec.kind === "group") {
        return groupColor(store.groupIndexMap[sec.group.id] ?? 0);
    }
    return "#94a3b8";
};

// 全选只作用于该区域中尚未分配到配置组的客户
const selectableCustomers = (sec) => sec.customers.filter((c) => !groupOf(c.id));

const allSectionSelected = (sec) => {
    const list = selectableCustomers(sec);
    return list.length > 0 && list.every((c) => isSelected(c.id));
};

const toggleSelectSection = (sec) => {
    const list = selectableCustomers(sec);
    if (!list.length) return;
    if (allSectionSelected(sec)) {
        list.forEach((c) => {
            if (isSelected(c.id)) store.toggleSelect(c.id);
        });
    } else {
        list.forEach((c) => {
            if (!isSelected(c.id)) store.toggleSelect(c.id);
        });
    }
};

// 切换显示方式时清空全选结果
watch(viewMode, () => {
    store.selection.splice(0);
});

const cardClass = (c) => {
    const g = groupOf(c.id);
    if (!g) return isSelected(c.id) ? "is-selected" : "is-unassigned";
    return g.status === "locked" ? "is-locked" : "is-draft";
};

const cardStyle = (c) => {
    const g = groupOf(c.id);
    if (!g) return {};
    const color = groupColor(store.groupIndexMap[g.id]);
    return { borderLeftColor: color, "--gc": color };
};

const tagClass = (c) => {
    if (!groupOf(c.id)) return isSelected(c.id) ? "tag-selected" : "tag-none";
    return "tag-group";
};

const tagStyle = (c) => {
    const g = groupOf(c.id);
    if (!g) return {};
    return {
        background: groupColor(store.groupIndexMap[g.id]),
        borderColor: "transparent",
        color: "#fff",
    };
};

const tagText = (c) => {
    const g = groupOf(c.id);
    if (!g) return isSelected(c.id) ? "已选择" : "未配置";
    return g.status === "locked"
        ? `配置组 ${store.groupIndexMap[g.id] + 1}`
        : `配置组 ${store.groupIndexMap[g.id] + 1} · 草稿`;
};

// 非外推月份（必须在参数配置页的「用电外推月份」之外的真实完整月份）
const requiredMonthsText = computed(() => {
    const skip = new Set(store.usageExtrapolateMonths || []);
    const months = Array.from({ length: 12 }, (_, index) => index + 1).filter(
        (month) => !skip.has(month)
    );
    return months.length ? `${months.join("、")} 月` : "全部月份";
});

const handleCardClick = async (c) => {
    const g = groupOf(c.id);
    if (g) {
        ElMessage.info(`已属于 ${g.name}`);
        return;
    }
    if (!store.isComplete(c)) {
        try {
            await ElMessageBox.confirm(
                `该客户 ${requiredMonthsText.value} 数据不完整，纳入后测算可能被阻断。是否仍要选择？`,
                "数据不完整",
                {
                    type: "warning",
                    confirmButtonText: "仍要选择",
                    cancelButtonText: "取消",
                }
            );
        } catch {
            return;
        }
    }
    store.toggleSelect(c.id);
};

const handleAssign = (cid, gid) => {
    const group = store.groups.find((g) => g.id === gid);
    if (store.assignMember(gid, cid) && group) {
        ElMessage.success(`已分配到 ${group.name}`);
    }
};

const notifyNoDraftGroup = () => {
    ElMessage.warning("暂无草稿配置组，请先勾选客户创建配置组，或解锁已有配置组");
};

const handleCreateGroup = () => {
    const id = store.createGroup(store.selection);
    if (id) ElMessage.success("已创建配置组草稿");
};
</script>

<style scoped>
.pool {
    background: #fff;
    border: 1px solid #dfe7f1;
    border-radius: 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05), 0 8px 24px -12px rgba(15, 23, 42, 0.18);
    padding: 16px 18px 18px;
    margin-bottom: 16px;
}
.pool-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 12px;
}
.cust-search {
    width: 220px;
    margin-left: auto;
}
.pool-title {
    font-size: 14.5px;
    font-weight: 650;
    color: #1f2937;
}
.pool-note {
    font-size: 11.5px;
    color: #8b95a5;
}
.pool-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding-bottom: 14px;
    margin-bottom: 14px;
    border-bottom: 1px dashed #e5ecf6;
}
.view-switch {
    display: flex;
    align-items: center;
    gap: 8px;
}
.view-label {
    font-size: 12.5px;
    color: #64748b;
    white-space: nowrap;
}
.view-seg {
    display: inline-flex;
    gap: 2px;
    padding: 3px;
    border-radius: 9px;
    background: #f1f5f9;
}
.seg-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding: 0 12px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #64748b;
    font-size: 12.5px;
    cursor: pointer;
    transition: background 0.15s, color 0.15s, box-shadow 0.15s;
}
.seg-btn:hover {
    color: #1d4ed8;
}
.seg-btn.active {
    background: #fff;
    color: #1d4ed8;
    font-weight: 600;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
}
.sel-count {
    margin-left: auto;
    font-size: 13px;
    color: #6b7280;
}
.sel-count b {
    font-size: 15px;
    color: #1f2937;
    margin: 0 2px;
}
.section-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.sec-line {
    flex: 1;
    margin: 0 4px;
    border-top: 1px dashed #e5ecf6;
}
.sec-head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    cursor: pointer;
    user-select: none;
    transition: background 0.15s;
}
.sec-head:hover {
    background: #f5f9ff;
}
.sec-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
}
.sec-title {
    font-size: 13px;
    font-weight: 600;
    color: #334155;
}
.sec-meta {
    font-size: 11.5px;
    color: #8b95a5;
}
.sec-status {
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    background: #fef7e6;
    color: #b45309;
}
.sec-status.locked {
    background: #e8f6f3;
    color: #0f766e;
}
.sec-arrow {
    font-size: 11px;
    color: #94a3b8;
}
.sec-select {
    padding: 1px 9px;
    border: 1px solid #c7dbff;
    border-radius: 999px;
    background: #eef4ff;
    color: #2f6fed;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 17px;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.sec-select:hover {
    background: #dfeaff;
    border-color: #9ec0f7;
    color: #1d4ed8;
}
.sec-select:disabled {
    border-color: #e2e8f0;
    background: #f8fafc;
    color: #cbd5e1;
    cursor: not-allowed;
}
.section-empty {
    padding: 8px 10px 2px;
    font-size: 11.5px;
    color: #8b95a5;
}
.cust-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(248px, 1fr));
    gap: 12px;
}
.cust-card {
    position: relative;
    padding: 12px 13px;
    border: 1px solid #e3eaf4;
    border-radius: 10px;
    background: #fff;
    cursor: pointer;
    transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
}
.cust-card:hover {
    border-color: #bdd3f8;
    box-shadow: 0 4px 14px -8px rgba(37, 99, 235, 0.35);
}
.cust-card.is-selected {
    border-color: #8fb6f2;
    background: linear-gradient(180deg, #fbfdff, #f4f8ff);
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.07);
}
.cust-card.is-draft,
.cust-card.is-locked {
    cursor: default;
    padding-left: 11px;
    border-left: 4px solid var(--gc, #cbd5e1);
}
.cust-card.is-draft {
    background: #fffcf1;
    border-color: #f3d9a8;
}
.cust-card.is-locked {
    background: #f3fbf8;
    border-color: #bfe6dc;
}
.cust-card.is-draft:hover,
.cust-card.is-locked:hover {
    box-shadow: none;
}
.cust-top {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding-right: 104px;
}
.cust-card.is-unassigned .cust-top {
    padding-right: 64px;
}
.cb {
    width: 16px;
    height: 16px;
    margin-top: 1px;
    border: 1.5px solid #c3cfe0;
    border-radius: 5px;
    background: #fff;
    flex: none;
}
.cb.checked {
    background: #2563eb;
    border-color: #2563eb;
    position: relative;
}
.cb.checked::after {
    content: "";
    position: absolute;
    left: 4px;
    top: 1px;
    width: 5px;
    height: 8px;
    border-right: 2px solid #fff;
    border-bottom: 2px solid #fff;
    transform: rotate(42deg);
}
.dot-mark {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    margin-top: 5px;
    flex: none;
    box-shadow: 0 0 0 3px rgba(148, 163, 184, 0.18);
}
.cust-main {
    min-width: 0;
}
.cust-name {
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.35;
    color: #1f2937;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.cust-code {
    margin-top: 2px;
    font-size: 11px;
    color: #8b95a5;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.cust-tag {
    position: absolute;
    top: 9px;
    right: 9px;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    line-height: 1.2;
    white-space: nowrap;
    background: #f1f4f9;
    color: #7b8797;
    border: 1px solid #e3e9f2;
}
.cust-tag.tag-selected {
    background: #eef4ff;
    border-color: #c9dcfa;
    color: #1d4ed8;
}
.cust-tag.tag-group {
    font-weight: 600;
    box-shadow: 0 2px 6px -2px rgba(15, 23, 42, 0.35);
}
.cust-meta {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 9px;
}
.pill {
    padding: 2px 7px;
    border-radius: 6px;
    font-size: 11px;
    background: #f2f5fa;
    color: #5b6675;
}
.pill.ok {
    background: #e8f6f3;
    color: #0f766e;
}
.pill.miss {
    background: #fef2f2;
    color: #dc2626;
}
.pill.q {
    background: #eef4ff;
    color: #1d4ed8;
}
.pill.sign {
    font-weight: 600;
}
.pill.sign::before {
    content: "";
    display: inline-block;
    width: 5px;
    height: 5px;
    margin-right: 4px;
    border-radius: 50%;
    background: currentColor;
    vertical-align: 1px;
}
.pill.sign-signed {
    background: #e8f6f3;
    color: #0f766e;
}
.pill.sign-pending {
    background: #fef7e6;
    color: #b45309;
}
.pill.sign-unsigned {
    background: #f2f5fa;
    color: #7b8797;
}
.cust-foot {
    display: flex;
    justify-content: flex-end;
    margin-top: 9px;
}
.assign-btn {
    height: 24px;
    padding: 0 9px;
    font-size: 11.5px;
}
.am-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-right: 8px;
}
.am-name {
    font-size: 12px;
}
.am-count {
    margin-left: auto;
    padding-left: 12px;
    color: #8b95a5;
    font-size: 11px;
}
</style>
