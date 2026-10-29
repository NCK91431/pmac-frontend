<template>
    <footer class="mg-footer" id="contact">
        <div class="mg-container">
            <h2 class="footer-title">
                赋能<span class="gradient-text">新能源投资商</span>
            </h2>
            <p class="footer-subtitle">
                成为新能源投资商最可靠的服务伙伴，让每一度电都创造价值
            </p>
            <p class="footer-desc">
                可提供：方案咨询 · 投资收益测算 · 案例白皮书下载
            </p>
            <div class="footer-buttons">
                <button class="btn btn-primary btn-glow" @click="emit('contact')">
                    预约微电网方案评估
                    <i class="bi bi-arrow-right"></i>
                </button>
                <button class="btn btn-outline" @click="emit('contact')">
                    获取投资收益测算报告
                    <i class="bi bi-file-earmark-bar-graph"></i>
                </button>
            </div>
            <p class="copyright">
                Copyright © 2000-2026 PILOT Corporation · 珠海派诺科技股份有限公司
            </p>
        </div>
    </footer>
</template>

<script setup>
const emit = defineEmits(["contact"]);
</script>

<style scoped>
.mg-footer {
    padding: 100px 20px 40px;
    text-align: center;
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
    border-top: 1px solid #e2e8f0;
    margin-top: 60px;
}

.mg-container {
    max-width: 900px;
    margin: 0 auto;
}

.footer-title {
    font-size: 2.6rem;
    font-weight: 800;
    color: #13294b;
    margin-bottom: 16px;
}

.gradient-text {
    background: linear-gradient(120deg, #0072ff, #00c6ff, #667eea);
    background-size: 200% auto;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    animation: gradientShift 4s ease infinite;
}

@keyframes gradientShift {
    0% { background-position: 0% center; }
    50% { background-position: 100% center; }
    100% { background-position: 0% center; }
}

.footer-subtitle {
    font-size: 1.2rem;
    color: #475569;
    margin-bottom: 12px;
}

.footer-desc {
    font-size: 0.95rem;
    color: #8a9bb0;
    margin-bottom: 40px;
}

.footer-buttons {
    display: flex;
    gap: 20px;
    justify-content: center;
    flex-wrap: wrap;
    margin-bottom: 60px;
}

.btn {
    padding: 15px 30px;
    border-radius: 50px;
    font-weight: 600;
    font-size: 1rem;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    transition: all 0.3s ease;
    border: none;
    cursor: pointer;
}

.btn-primary {
    background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
    color: white;
}

.btn-outline {
    background: transparent;
    color: #0072ff;
    border: 2px solid #0072ff;
}

.btn-outline:hover {
    background: rgba(0, 114, 255, 0.05);
}

.btn-glow {
    box-shadow: 0 0 20px rgba(0, 114, 255, 0.5);
    animation: pulse 2s infinite;
}

@keyframes pulse {
    0% { box-shadow: 0 0 20px rgba(0, 114, 255, 0.5); }
    50% { box-shadow: 0 0 30px rgba(0, 114, 255, 0.8); }
    100% { box-shadow: 0 0 20px rgba(0, 114, 255, 0.5); }
}

.copyright {
    color: #8a9bb0;
    font-size: 0.85rem;
    margin: 0;
}

@media (max-width: 768px) {
    .mg-footer {
        padding: 60px 20px 30px;
    }
    .footer-title {
        font-size: 1.8rem;
    }
    .footer-buttons {
        flex-direction: column;
        align-items: center;
    }
    .btn {
        width: 100%;
        max-width: 300px;
        justify-content: center;
    }
}
</style>
