import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Error handling interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

// Conversation APIs
export const conversationAPI = {
  // Get all conversations
  getAll: (params = {}) => api.get('/conversations/', { params }),
  
  // Get specific conversation with messages
  getById: (id) => api.get(`/conversations/${id}/`),
  
  // Create new conversation
  create: (data) => api.post('/conversations/', data),
  
  // Update conversation
  update: (id, data) => api.patch(`/conversations/${id}/`, data),
  
  // Send message and get AI response
  sendMessage: (conversationId, content) => 
    api.post('/conversations/send_message/', {
      conversation_id: conversationId,
      content: content,
    }),
  
  // End conversation
  end: (id) => api.post(`/conversations/${id}/end/`),
  
  // Query past conversations
  queryPast: (query) => 
    api.post('/conversations/query_past/', { query }),
};

export default api;
