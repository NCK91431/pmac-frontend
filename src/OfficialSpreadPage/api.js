import request from '@/utils/request'

const BASE = '/api/official-price-data'

export function officialSpreadRecordsApi() {
  return request.get(`${BASE}/records`)
}

export function officialSpreadDetailApi(date) {
  return request.get(`${BASE}/${date}`)
}

export function fetchOfficialSpreadApi(date) {
  return request.post(`${BASE}/fetch`, { date })
}
