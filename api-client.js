// ============================================================================
// FRONTEND API CLIENT - PRODUCTION
// ============================================================================
// החיבור המלא בין Frontend ל-Backend. כל הפונקציות מחוברות לאמיתי.

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// ============================================================================
// TOKEN MANAGEMENT
// ============================================================================

let authToken = localStorage.getItem('authToken') || null;

const setAuthToken = (token) => {
  authToken = token;
  localStorage.setItem('authToken', token);
};

const getAuthToken = () => authToken;

const clearAuthToken = () => {
  authToken = null;
  localStorage.removeItem('authToken');
};

// ============================================================================
// API REQUEST HELPER
// ============================================================================

const apiRequest = async (method, endpoint, data = null, isFormData = false) => {
  try {
    const options = {
      method,
      headers: {
        'Authorization': authToken ? `Bearer ${authToken}` : ''
      }
    };

    if (isFormData) {
      options.body = data;
    } else if (data) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(data);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);

    if (response.status === 401) {
      clearAuthToken();
      window.location.href = '/login';
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'API Error');
    }

    return result;
  } catch (error) {
    console.error(`API Error: ${method} ${endpoint}`, error);
    throw error;
  }
};

// ============================================================================
// AUTHENTICATION API
// ============================================================================

export const authAPI = {
  register: async (email, password, fullName) => {
    const result = await apiRequest('POST', '/api/auth/register', {
      email,
      password,
      fullName
    });

    if (result.success) {
      setAuthToken(result.user.id);
    }

    return result;
  },

  login: async (email, password) => {
    const result = await apiRequest('POST', '/api/auth/login', {
      email,
      password
    });

    if (result.success) {
      setAuthToken(result.user.id);
    }

    return result;
  },

  logout: async () => {
    await apiRequest('POST', '/api/auth/logout');
    clearAuthToken();
    return { success: true };
  },

  getCurrentUser: () => {
    return authToken ? { id: authToken } : null;
  }
};

// ============================================================================
// PROJECTS API
// ============================================================================

export const projectAPI = {
  create: async (projectData) => {
    return await apiRequest('POST', '/api/projects', projectData);
  },

  getAll: async () => {
    return await apiRequest('GET', '/api/projects');
  },

  getById: async (projectId) => {
    return await apiRequest('GET', `/api/projects/${projectId}`);
  },

  update: async (projectId, updateData) => {
    return await apiRequest('PUT', `/api/projects/${projectId}`, updateData);
  },

  delete: async (projectId) => {
    return await apiRequest('DELETE', `/api/projects/${projectId}`);
  }
};

// ============================================================================
// FILE UPLOAD API - WITH REAL OCR/AI
// ============================================================================

export const fileAPI = {
  uploadBlueprint: async (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);

    const options = {
      method: 'POST',
      headers: {
        'Authorization': authToken ? `Bearer ${authToken}` : ''
      },
      body: formData
    };

    const response = await fetch(
      `${API_BASE_URL}/api/projects/${projectId}/blueprints`,
      options
    );

    if (!response.ok) {
      throw new Error('Blueprint upload failed');
    }

    const result = await response.json();

    // Return both the saved blueprint and extracted data
    return {
      success: true,
      blueprint: result.blueprint,
      extractedData: result.extractedData
    };
  },

  uploadPhoto: async (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);

    const options = {
      method: 'POST',
      headers: {
        'Authorization': authToken ? `Bearer ${authToken}` : ''
      },
      body: formData
    };

    const response = await fetch(
      `${API_BASE_URL}/api/projects/${projectId}/photos`,
      options
    );

    if (!response.ok) {
      throw new Error('Photo upload failed');
    }

    const result = await response.json();

    return {
      success: true,
      photo: result.photo,
      analysis: result.analysis
    };
  },

  uploadVideo: async (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);

    const options = {
      method: 'POST',
      headers: {
        'Authorization': authToken ? `Bearer ${authToken}` : ''
      },
      body: formData
    };

    const response = await fetch(
      `${API_BASE_URL}/api/projects/${projectId}/videos`,
      options
    );

    if (!response.ok) {
      throw new Error('Video upload failed');
    }

    return await response.json();
  },

  uploadVoice: async (projectId, file, description, duration) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('description', description);
    formData.append('duration', duration);

    const options = {
      method: 'POST',
      headers: {
        'Authorization': authToken ? `Bearer ${authToken}` : ''
      },
      body: formData
    };

    const response = await fetch(
      `${API_BASE_URL}/api/projects/${projectId}/voice`,
      options
    );

    if (!response.ok) {
      throw new Error('Voice upload failed');
    }

    const result = await response.json();

    // Return transcription from real Google Cloud Speech-to-Text
    return {
      success: true,
      voice: result.voice,
      transcription: result.transcription,
      workDetected: result.workDetected
    };
  }
};

// ============================================================================
// QUOTES API
// ============================================================================

export const quoteAPI = {
  create: async (projectId, quoteData) => {
    return await apiRequest('POST', `/api/projects/${projectId}/quotes`, quoteData);
  },

  getByProject: async (projectId) => {
    return await apiRequest('GET', `/api/projects/${projectId}/quotes`);
  },

  sendPDF: async (projectId, quoteId, quoteData, projectData, clientEmail) => {
    return await apiRequest('POST', `/api/projects/${projectId}/quotes/${quoteId}/send`, {
      quoteData,
      projectData,
      clientEmail
    });
  }
};

// ============================================================================
// EXPORT FOR REACT COMPONENTS
// ============================================================================

export default {
  authAPI,
  projectAPI,
  fileAPI,
  quoteAPI,
  getAuthToken,
  setAuthToken,
  clearAuthToken
};
