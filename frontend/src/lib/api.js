import axios from 'axios';

const http = axios.create({ baseURL: '/api', timeout: 10000 });

export const api = {
  getRoutes: (origin, destination) =>
    http.post('/routes', { origin, destination }),

  signalOptimize: (location, flows) =>
    http.post('/signal-optimize', { location, flows }),

  chatbot: (message) =>
    http.post('/chatbot', { message }),

  getHistory: (location, hours = 6) =>
    http.get('/history', { params: { location, hours } }),

  getStats: () =>
    http.get('/stats'),

  getMLMetrics: () =>
    http.get('/ml-metrics'),
};
