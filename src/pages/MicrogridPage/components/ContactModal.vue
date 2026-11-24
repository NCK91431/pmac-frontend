<template>
    <Teleport to="body">
        <div v-if="modelValue" class="contact-overlay" @click.self="close">
            <div class="contact-modal">
                <button class="modal-close" @click="close" aria-label="关闭">
                    <i class="bi bi-x-lg"></i>
                </button>
                <div class="modal-icon"><i class="bi bi-headset"></i></div>
                <h3 class="modal-title">合作热线</h3>
                <p class="modal-sub">方案咨询 · 收益测算 · 案例白皮书</p>
                <div class="phone-row">
                    <span class="phone">{{ phone }}</span>
                    <span class="wx-tag">微信同号</span>
                </div>
                <div class="modal-actions">
                    <a class="btn btn-primary" :href="`tel:${phone}`">
                        <i class="bi bi-telephone-fill"></i>拨打电话
                    </a>
                    <button class="btn btn-outline" @click="copyPhone">
                        <i class="bi" :class="copied ? 'bi-check-lg' : 'bi-clipboard'"></i>
                        {{ copied ? "已复制" : "复制号码" }}
                    </button>
                </div>
                <p class="modal-tip">工作时间 9:00-18:00，也可直接添加微信沟通</p>
            </div>
        </div>
    </Teleport>
</template>

<script setup>
import { ref } from "vue";

defineProps({
    modelValue: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue"]);

const phone = "18679510800";
const copied = ref(false);

const close = () => emit("update:modelValue", false);

const copyPhone = async () => {
    try {
        await navigator.clipboard.writeText(phone);
    } catch (err) {
        /* 非 HTTPS 或旧浏览器下 clipboard 不可用，忽略即可 */
    }
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
};
</script>

<style scoped>
.contact-overlay {
    position: fixed;
    inset: 0;
    z-index: 2000;
    background: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
}
.contact-modal {
    position: relative;
    width: 100%;
    max-width: 420px;
    background: #fff;
    border-radius: 22px;
    padding: 44px 32px 30px;
    text-align: center;
    box-shadow: 0 30px 70px -20px rgba(0, 40, 90, 0.45);
    animation: modalIn 0.25s ease-out;
}
@keyframes modalIn {
    from {
        opacity: 0;
        transform: translateY(12px) scale(0.97);
    }
    to {
        opacity: 1;
        transform: none;
    }
}
.modal-close {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    background: #f1f5f9;
    color: #64748b;
    cursor: pointer;
}
.modal-close:hover {
    background: #e2e8f0;
}
.modal-icon {
    width: 64px;
    height: 64px;
    margin: 0 auto 14px;
    border-radius: 20px;
    background: linear-gradient(135deg, #0072ff, #00c6ff);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 12px 26px -12px rgba(0, 114, 255, 0.8);
}
.modal-icon i {
    font-size: 30px;
    color: #fff;
}
.modal-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: #13294b;
    margin: 0 0 6px;
}
.modal-sub {
    color: #8a9bb0;
    font-size: 0.9rem;
    margin: 0 0 22px;
}
.phone-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin-bottom: 24px;
}
.phone {
    font-size: 1.9rem;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: #0072ff;
    font-variant-numeric: tabular-nums;
}
.wx-tag {
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 0.78rem;
    color: #059669;
    background: rgba(16, 185, 129, 0.12);
}
.modal-actions {
    display: flex;
    gap: 12px;
    justify-content: center;
}
.btn {
    flex: 1;
    padding: 13px 18px;
    border-radius: 50px;
    font-weight: 600;
    font-size: 0.95rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    text-decoration: none;
    border: none;
}
.btn-primary {
    background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
    color: #fff;
    box-shadow: 0 10px 24px -12px rgba(0, 114, 255, 0.8);
}
.btn-outline {
    background: #fff;
    color: #0072ff;
    border: 1.5px solid #0072ff;
}
.btn-outline:hover {
    background: rgba(0, 114, 255, 0.06);
}
.modal-tip {
    margin: 18px 0 0;
    font-size: 0.8rem;
    color: #94a3b8;
}
</style>
