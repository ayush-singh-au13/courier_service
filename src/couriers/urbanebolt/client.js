import axios from 'axios';
import { config } from '../../config/index.js';
import { withRetry, isRetryableError } from '../../utils/retry.js';
import { AppError, ErrorCodes } from '../../errors/AppError.js';

export class UrbaneBoltClient {
  constructor() {
    this.cfg = config.couriers.urbanebolt;
    this.token = null;
    this.tokenExpiresAt = 0;

    this.http = axios.create({
      baseURL: this.cfg.baseUrl,
      timeout: this.cfg.timeoutMs,
      headers: { 'Content-Type': 'application/json' },
    });
  }


  async authenticate(force = false) {
    if (!force && this.token && Date.now() < this.tokenExpiresAt) {
      return this.token;
    }

    console.log("Authenticating with UrbaneBolt...",this.cfg);

    const response = await this.http.post('/api/v1/auth/getToken/', {
      username: this.cfg.username,
      password: this.cfg.password,
    });

    console.log("auth response", response.data);
    const token = response.data?.token || response.data?.access_token || response.data?.data?.token;
    if (!token) {
      throw new AppError(502, ErrorCodes.COURIER_UNAVAILABLE, 'Failed to obtain courier authentication token');
    }

    this.token = token;
    this.tokenExpiresAt = Date.now() + 55 * 60 * 1000;
    return this.token;
  }

  async request(config, retriedAuth = false) {
    const token = await this.authenticate();

    try {
      return await withRetry(
        () =>
          this.http.request({
            ...config,
            headers: {
              ...config.headers,
              Authorization: `Bearer ${token}`,
            },
          }),
        {
          retries: this.cfg.retryCount,
          delayMs: this.cfg.retryDelayMs,
          shouldRetry: isRetryableError,
        }
      );
    } catch (err) {
      const status = err.response?.status;

      if (status === 401 && !retriedAuth) {
        await this.authenticate(true);
        return this.request(config, true);
      }

      throw this.normalizeError(err);
    }
  }

  normalizeError(err) {
    const status = err.response?.status;
    const courierMessage = err.response?.data?.message || err.response?.data?.error;

    if (status >= 400 && status < 500) {
      return new AppError(
        502,
        ErrorCodes.COURIER_CLIENT_ERROR,
        'Courier rejected the request',
        { courierStatus: status, hint: courierMessage ? 'See logs for details' : undefined }
      );
    }

    return new AppError(
      503,
      ErrorCodes.COURIER_SERVER_ERROR,
      'Courier service is temporarily unavailable',
      { courierStatus: status }
    );
  }

  async manifest(payload) {
    const response = await this.request({
      method: 'POST',
      url: '/api/v1/services/manifest/',
      data: payload,
    });
    console.log('Manifest response:', response.data);
    return response.data;
  }

  async track(awb) {
    const response = await this.request({
      method: 'GET',
      url: '/api/v1/services/tracking-pub/',
      params: { awb },
    });
    return response.data;
  }

  async cancel(awb) {
    const response = await this.request({
      method: 'POST',
      url: '/api/v1/services/cancel/',
      data: { awbs: awb },
    });
    return response.data;
  }
}
