/* 工商业微电网优化试用调查问卷接口 */
import request from "@/utils/request";

export function submitSurvey(data) {
    return request.post("/api/microgrid-survey", data);
}

export function fetchMySurveys(params) {
    return request.get("/api/microgrid-survey/mine", { params });
}

export function fetchAllSurveys(params) {
    return request.get("/api/microgrid-survey", { params });
}

export function fetchSurveyDetail(id, params) {
    return request.get(`/api/microgrid-survey/${id}`, { params });
}

export function fetchWechatAuthorizeUrl(redirect) {
    return request.get("/api/microgrid-survey/wechat/authorize-url", {
        params: { redirect },
    });
}

export function exchangeWechatCode(code) {
    return request.post("/api/microgrid-survey/wechat/exchange", { code });
}
