import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function formatApiError(err) {
  if (err?.response?.data?.detail) {
    return typeof err.response.data.detail === 'string'
      ? err.response.data.detail
      : JSON.stringify(err.response.data.detail)
  }
  if (err?.message) {
    return `${err.message} (Backend: ${API_BASE_URL})`
  }
  return `Unable to reach MaintAI backend at ${API_BASE_URL}`
}

export const api = {
  getHealth: () => client.get('/api/health').then((r) => r.data),
  getDashboard: () => client.get('/api/dashboard').then((r) => r.data),
  getInventory: (params = {}) => client.get('/api/inventory', { params }).then((r) => r.data),
  getInventoryRecommendations: (onlyReorder = true) =>
    client.get('/api/inventory/recommendations', { params: { only_reorder: onlyReorder } }).then((r) => r.data),
  getAssets: () => client.get('/api/assets').then((r) => r.data),
  getAssetHistory: (assetId) => client.get(`/api/assets/${assetId}/history`).then((r) => r.data),
  getAlerts: (params = {}) => client.get('/api/alerts', { params }).then((r) => r.data),
  getMaintenance: () => client.get('/api/maintenance').then((r) => r.data),
  getMaintenancePriorities: () => client.get('/api/maintenance/priorities').then((r) => r.data),
  updateWorkOrderStatus: (workOrderId, status) =>
    client.patch(`/api/maintenance/${workOrderId}/status`, { status }).then((r) => r.data),
  getModelMetrics: () => client.get('/api/models/metrics').then((r) => r.data),
  postForecast: (part_id, horizon = 14) =>
    client.post('/api/forecast', { part_id, horizon }).then((r) => r.data),
  postAnomalyDetection: (payload) =>
    client.post('/api/anomaly-detection', payload).then((r) => r.data),
  postSimulate: (payload) =>
    client.post('/api/simulate', payload).then((r) => r.data),
  postCopilot: (question, files = []) => {
    const formData = new FormData()
    formData.append('question', question)
    files.forEach((file) => formData.append('files', file))
    return client
      .post('/api/copilot', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data)
  },
}
