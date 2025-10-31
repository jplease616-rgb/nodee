import axios from 'axios';
import { io, Socket } from 'socket.io-client';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'https://nodejs-security-backend-93963fc0a87b.herokuapp.com';
const WS_URL = process.env.REACT_APP_WS_URL || 'wss://nodejs-security-backend-93963fc0a87b.herokuapp.com';

// Create axios instance
const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Socket.IO connection
let socket: Socket | null = null;

export const connectSocket = () => {
  if (!socket) {
    socket = io(WS_URL, {
      transports: ['websocket', 'polling']
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Security API
export const securityAPI = {
  uploadFile: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post('/security/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    
    return response.data;
  },

  startScan: async (fileId: string, options: any) => {
    const response = await api.post('/security/scan', {
      fileId,
      options
    });
    
    return response.data;
  },

  getScanResults: async (scanId: string) => {
    const response = await api.get(`/security/results/${scanId}`);
    return response.data;
  },

  getScanStatus: async (scanId: string) => {
    const response = await api.get(`/security/status/${scanId}`);
    return response.data;
  },

  deleteScan: async (scanId: string) => {
    const response = await api.delete(`/security/scan/${scanId}`);
    return response.data;
  }
};

// Build API
export const buildAPI = {
  createBuild: async (projectFile: File, config: any) => {
    const formData = new FormData();
    formData.append('project', projectFile);
    formData.append('config', JSON.stringify(config));
    
    const response = await api.post('/build/create', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    
    return response.data;
  },

  getBuildStatus: async (buildId: string) => {
    const response = await api.get(`/build/status/${buildId}`);
    return response.data;
  },

  downloadApk: async (buildId: string) => {
    const response = await api.get(`/build/download/${buildId}`, {
      responseType: 'blob'
    });
    
    return response.data;
  },

  saveBuildConfig: async (config: any) => {
    const response = await api.post('/build/config', config);
    return response.data;
  },

  getBuildHistory: async () => {
    const response = await api.get('/build/history');
    return response.data;
  }
};

// Analysis API
export const analysisAPI = {
  analyzeVulnerability: async (vulnerability: any) => {
    const response = await api.post('/analysis/vulnerability', vulnerability);
    return response.data;
  },

  analyzeCode: async (code: string, language: string) => {
    const response = await api.post('/analysis/code', {
      code,
      language
    });
    return response.data;
  },

  getSuggestions: async (analysisId: string) => {
    const response = await api.get(`/analysis/suggestions/${analysisId}`);
    return response.data;
  },

  getFixRecommendation: async (vulnerability: any) => {
    const response = await api.post('/analysis/fix-recommendation', vulnerability);
    return response.data;
  }
};

export default api;