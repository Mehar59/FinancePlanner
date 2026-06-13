import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('capital_compass_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function currency(value) {
  return inr.format(Number(value || 0));
}

export function percent(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function daysRemaining(date) {
  const end = new Date(`${date}T23:59:59`);
  const diff = Math.ceil((end - new Date()) / 86400000);
  return diff;
}

export function progress(current, target) {
  if (!target) return 0;
  return Math.min(100, Math.round((Number(current || 0) / Number(target)) * 100));
}
