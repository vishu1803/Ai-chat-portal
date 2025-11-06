import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ChatInterface from './pages/ChatInterface';
import ConversationsDashboard from './pages/ConversationsDashboard';
import ConversationIntelligence from './pages/ConversationIntelligence';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <Routes>
          <Route path="/" element={<ChatInterface />} />
          <Route path="/chat" element={<ChatInterface />} />
          <Route path="/chat/:id" element={<ChatInterface />} />
          <Route path="/conversations" element={<ConversationsDashboard />} />
          <Route path="/intelligence" element={<ConversationIntelligence />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
