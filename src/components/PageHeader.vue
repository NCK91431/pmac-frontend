<template>
    <div class="page-head">
        <span class="title-mark"><i :class="icon" /></span>
        <div class="head-text">
            <h1 class="page-title">{{ title }}</h1>
            <p v-if="subtitle" class="page-sub">{{ subtitle }}</p>
        </div>
        <div v-if="$slots.actions" class="page-actions">
            <slot name="actions" />
        </div>
    </div>
</template>

<script setup>
defineProps({
    title: { type: String, required: true },
    subtitle: { type: String, default: "" },
    icon: { type: String, default: "bi bi-graph-up" },
});
</script>

<style scoped>
.page-head {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
}
.title-mark {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 38px;
    height: 38px;
    border-radius: 11px;
    background: linear-gradient(135deg, #2f6fd0 0%, #5b9be6 100%);
    color: #fff;
    font-size: 18px;
    box-shadow: 0 6px 14px -6px rgba(47, 111, 208, 0.55);
}
.head-text {
    min-width: 0;
}
.page-title {
    margin: 0 0 3px;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.2px;
    color: #16202b;
}
.page-sub {
    margin: 0;
    font-size: 12.5px;
    letter-spacing: 0.1px;
    color: #6b7a8c;
}
.page-actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
}
</style>
