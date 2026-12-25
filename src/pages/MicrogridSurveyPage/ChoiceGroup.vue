<template>
    <div class="choice-group" :style="{ '--cols': columns }">
        <el-checkbox-group
            v-if="multiple"
            :model-value="modelValue"
            :disabled="disabled"
            class="choice-list"
            @update:model-value="onChange"
        >
            <el-checkbox
                v-for="option in options"
                :key="option.value"
                :value="option.value"
                border
                class="choice-item"
            >
                <span class="choice-label">{{ option.label }}</span>
                <span v-if="option.hint" class="choice-hint">{{ option.hint }}</span>
            </el-checkbox>
        </el-checkbox-group>

        <el-radio-group
            v-else
            :model-value="modelValue"
            :disabled="disabled"
            class="choice-list"
            @update:model-value="onChange"
        >
            <el-radio
                v-for="option in options"
                :key="option.value"
                :value="option.value"
                border
                class="choice-item"
            >
                <span class="choice-label">{{ option.label }}</span>
                <span v-if="option.hint" class="choice-hint">{{ option.hint }}</span>
            </el-radio>
        </el-radio-group>
    </div>
</template>

<script setup>
const props = defineProps({
    modelValue: { type: [String, Array], default: "" },
    options: { type: Array, required: true },
    multiple: { type: Boolean, default: false },
    columns: { type: Number, default: 1 },
    disabled: { type: Boolean, default: false },
});

const emit = defineEmits(["update:modelValue"]);

function onChange(value) {
    emit("update:modelValue", value);
}
</script>

<style scoped>
.choice-list {
    display: grid;
    grid-template-columns: repeat(var(--cols, 1), minmax(0, 1fr));
    gap: 10px;
    width: 100%;
}

.choice-list :deep(.el-checkbox),
.choice-list :deep(.el-radio) {
    width: 100%;
    height: auto;
    min-height: 44px;
    margin: 0;
    padding: 9px 12px;
    border-radius: 12px;
    border: 1px solid #dbe5f1;
    background: #f8fbff;
    transition: all 0.2s ease;
    white-space: normal;
    align-items: flex-start;
}

.choice-list :deep(.el-checkbox__input),
.choice-list :deep(.el-radio__input) {
    margin-top: 2px;
    flex: none;
}

.choice-list :deep(.el-checkbox__label),
.choice-list :deep(.el-radio__label) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-left: 8px;
    line-height: 1.5;
    white-space: normal;
    color: #13294b;
    font-size: 15px;
    font-weight: 500;
}

.choice-list :deep(.el-checkbox.is-bordered.is-checked),
.choice-list :deep(.el-radio.is-bordered.is-checked) {
    border-color: #2f7de1;
    background: #eef6ff;
}

.choice-list :deep(.el-checkbox:hover),
.choice-list :deep(.el-radio:hover) {
    border-color: #7fb0ea;
}

.choice-hint {
    color: #8a9bb0;
    font-size: 12px;
}

@media (max-width: 768px) {
    .choice-list {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
