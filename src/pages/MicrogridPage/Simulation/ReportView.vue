<template>
    <div class="report">
        <header class="report-head">
            <h2 class="report-title">{{ reportMeta.title }}</h2>
            <p class="report-period">{{ reportMeta.period }}</p>
        </header>

        <div class="report-cards">
            <div class="report-card" v-for="c in reportMeta.cards" :key="c.label">
                <span class="card-label">{{ c.label }}</span>
                <strong class="card-value">{{ c.value }}</strong>
            </div>
        </div>

        <h3 class="report-sub">收益汇总</h3>
        <div class="table-wrap">
            <table class="report-table">
                <thead>
                    <tr>
                        <th>收益类别</th>
                        <th>现场收益_元</th>
                        <th>优化收益_元</th>
                        <th>增量_元</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in summaryRows" :key="row.category" :class="{ 'row-total': row.total }">
                        <td>{{ row.category }}</td>
                        <td>{{ row.field }}</td>
                        <td>{{ row.optimized }}</td>
                        <td class="delta">{{ row.delta }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p class="report-note">{{ summaryNote }}</p>

        <p class="download-row">
            <template v-for="(d, i) in downloads" :key="d.label">
                <a :href="d.href" class="download-link" @click.prevent>{{ d.label }}</a>
                <span v-if="i < downloads.length - 1" class="dot">·</span>
            </template>
        </p>

        <figure class="summary-figure">
            <img class="summary-img" :src="summaryImg" :alt="summaryImage.caption" loading="lazy" />
            <figcaption>{{ summaryImage.caption }}</figcaption>
        </figure>

        <h3 class="report-sub">统一收益公式</h3>
        <p class="report-text">{{ formulaText }}</p>
        <p class="report-text muted">{{ formulaDetail }}</p>

        <h3 class="report-sub">验证与口径</h3>
        <p class="report-text">{{ validationText }}</p>
        <ul class="report-list">
            <li v-for="text in validationBullets" :key="text">{{ text }}</li>
        </ul>

        <h3 class="report-sub">数据质量</h3>
        <div class="table-wrap">
            <table class="report-table">
                <thead>
                    <tr>
                        <th>数据流</th>
                        <th>名称</th>
                        <th>观测点</th>
                        <th>插值分钟点</th>
                        <th>常见采样间隔_分</th>
                        <th>最长未观测_分</th>
                        <th>负载负值点</th>
                        <th>最低负载_kW</th>
                        <th>平衡误差_kW</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in dataQualityRows" :key="row.stream">
                        <td>{{ row.stream }}</td>
                        <td>{{ row.name }}</td>
                        <td>{{ row.points }}</td>
                        <td>{{ row.interpolated }}</td>
                        <td>{{ row.interval }}</td>
                        <td>{{ row.maxGap }}</td>
                        <td>{{ row.negatives }}</td>
                        <td>{{ row.minLoad }}</td>
                        <td>{{ row.balanceError }}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <h3 class="report-sub">每日收益</h3>
        <div class="table-wrap">
            <table class="report-table daily-table">
                <thead>
                    <tr>
                        <th v-for="h in dailyHeaders" :key="h">{{ h }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in dailyRows" :key="row[0]">
                        <td v-for="(cell, i) in row" :key="i" :class="{ 'delta': i === row.length - 1 }">
                            {{ cell }}
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <details class="params">
            <summary>本次参数</summary>
            <div class="table-wrap">
                <table class="report-table params-table">
                    <thead>
                        <tr><th>参数</th><th>值</th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="[k, v] in parameterRows" :key="k">
                            <td>{{ k }}</td>
                            <td>{{ v }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </details>

        <p class="report-footnote">原始文件未修改。参数、数据清单及源文件SHA-256校验值保存在本次结果目录。</p>
    </div>
</template>

<script setup>
import { mgImg } from "../components/assets";
import {
    reportMeta,
    summaryRows,
    summaryNote,
    downloads,
    summaryImage,
    formulaText,
    formulaDetail,
    validationText,
    validationBullets,
    dataQualityRows,
    dailyHeaders,
    dailyRows,
    parameterRows,
} from "./reportData";

const summaryImg = mgImg(
    "electricity storage revenue summary bar chart, daily profit comparison, clean blue dashboard style",
    "landscape_16_9",
);
</script>

<style scoped>
.report {
    background: rgba(255, 255, 255, 0.82);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 25px;
    padding: 40px;
    box-shadow: 0 25px 50px -20px rgba(0, 60, 130, 0.3);
}

.report-head {
    margin-bottom: 28px;
}

.report-title {
    font-size: 1.8rem;
    font-weight: 800;
    color: #13294b;
    margin: 0 0 10px;
}

.report-period {
    color: #5a6b8c;
    font-size: 0.95rem;
    line-height: 1.7;
    margin: 0;
}

.report-cards {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 36px;
}

.report-card {
    flex: 1;
    min-width: 180px;
    background: #eef7f8;
    border-radius: 16px;
    padding: 20px 22px;
}

.card-label {
    display: block;
    color: #52677a;
    font-size: 0.9rem;
    margin-bottom: 8px;
}

.card-value {
    font-size: 1.7rem;
    color: #087f8c;
    font-weight: 800;
}

.report-sub {
    font-size: 1.25rem;
    font-weight: 700;
    color: #13294b;
    margin: 36px 0 16px;
    padding-left: 14px;
    border-left: 4px solid transparent;
    border-image: linear-gradient(180deg, #00c6ff, #0072ff) 1;
}

.table-wrap {
    overflow-x: auto;
}

.report-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.report-table th,
.report-table td {
    padding: 10px 12px;
    border-bottom: 1px solid #e0e7ed;
    text-align: right;
    white-space: nowrap;
    color: #2d4a74;
}

.report-table th {
    background: #edf2f7;
    color: #13294b;
    font-weight: 700;
}

.report-table th:first-child,
.report-table td:first-child {
    text-align: left;
}

.daily-table th,
.daily-table td {
    font-size: 0.8rem;
    padding: 8px 10px;
}

.report-table .delta {
    color: #0072ff;
    font-weight: 700;
}

.row-total td {
    font-weight: 800;
    color: #13294b;
}

.report-note,
.report-text {
    color: #2d4a74;
    font-size: 0.92rem;
    line-height: 1.8;
    margin: 14px 0;
}

.muted {
    color: #52677a;
    font-size: 0.88rem;
}

.download-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    margin: 18px 0;
    font-size: 0.9rem;
}

.download-link {
    color: #087f8c;
    font-weight: 600;
    cursor: pointer;
}

.download-link:hover {
    text-decoration: underline;
}

.dot {
    color: #8a9bb0;
}

.summary-figure {
    margin: 24px 0 0;
}

.summary-img {
    width: 100%;
    border-radius: 16px;
    display: block;
}

.summary-figure figcaption {
    text-align: center;
    color: #8a9bb0;
    font-size: 0.82rem;
    margin-top: 10px;
}

.report-list {
    margin: 0;
    padding-left: 20px;
    color: #2d4a74;
    font-size: 0.9rem;
    line-height: 1.8;
}

.report-list li {
    margin: 6px 0;
}

.params {
    margin-top: 32px;
    background: #f7fafc;
    border-radius: 14px;
    padding: 16px 20px;
}

.params summary {
    cursor: pointer;
    font-weight: 700;
    color: #13294b;
}

.params-table {
    margin-top: 12px;
}

.report-footnote {
    color: #8a9bb0;
    font-size: 0.8rem;
    margin: 26px 0 0;
}

@media (max-width: 768px) {
    .report {
        padding: 22px 18px;
    }
    .report-title {
        font-size: 1.35rem;
    }
    .card-value {
        font-size: 1.35rem;
    }
    .report-card {
        min-width: 100%;
    }
}
</style>
