import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  timeout: 15000,
});

const inFlightGets = new Map();

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("paalnote_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message ||
      (error.code === "ECONNABORTED" ? "Request timed out. Please try again." : error.message) ||
      "Something went wrong";
    return Promise.reject(new Error(message));
  }
);

export const dedupedGet = (url, params = {}) => {
  const key = `${url}?${JSON.stringify(params)}`;
  if (inFlightGets.has(key)) {
    return inFlightGets.get(key);
  }
  const promise = api.get(url, { params }).finally(() => {
    inFlightGets.delete(key);
  });
  inFlightGets.set(key, promise);
  return promise;
};

export default api;
