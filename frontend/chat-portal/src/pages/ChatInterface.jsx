import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, Plus, StopCircle, Loader2 } from 'lucide-react';
import MessageBubble from '../components/MessageBubble';
import LoadingSpinner from '../components/LoadingSpinner';
import { conversationAPI } from '../services/api';
import { MessageSquare, Bot } from 'lucide-react';

const ChatInterface = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  // Auto-scroll to bottom when messages change
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load conversation if ID is provided
  useEffect(() => {
    if (id) {
      loadConversation(id);
    }
  }, [id]);

  const loadConversation = async (conversationId) => {
    setLoading(true);
    setError(null);
    try {
      const response = await conversationAPI.getById(conversationId);
      setConversation(response.data);
      setMessages(response.data.messages || []);
    } catch (err) {
      setError('Failed to load conversation');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleStartNewConversation = async () => {
    try {
      const response = await conversationAPI.create({ title: '' });
      const newConv = response.data;
      setConversation(newConv);
      setMessages([]);
      setInputMessage('');
      setError(null);
      // Update URL without page reload
      navigate(`/chat/${newConv.id}`, { replace: true });
    } catch (err) {
      setError('Failed to create conversation');
      console.error(err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (!inputMessage.trim()) return;
    
    // Create conversation if doesn't exist
    if (!conversation) {
      try {
        const response = await conversationAPI.create({ title: '' });
        const newConv = response.data;
        setConversation(newConv);
        navigate(`/chat/${newConv.id}`, { replace: true });
        // Continue with sending message
        await sendMessage(newConv.id, inputMessage);
      } catch (err) {
        setError('Failed to create conversation');
        console.error(err);
      }
      return;
    }

    await sendMessage(conversation.id, inputMessage);
  };

  const sendMessage = async (conversationId, content) => {
    setSending(true);
    setError(null);
    
    const userMessage = {
      content,
      sender: 'user',
      timestamp: new Date().toISOString(),
    };
    
    // Optimistically add user message
    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    try {
      const response = await conversationAPI.sendMessage(conversationId, content);
      
      // Replace optimistic message with actual messages from server
      setMessages(response.data.conversation.messages);
      setConversation(response.data.conversation);
      
    } catch (err) {
      setError('Failed to send message. Please try again.');
      console.error(err);
      // Remove optimistic message on error
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setSending(false);
    }
  };

  const handleEndConversation = async () => {
    if (!conversation) return;
    
    if (!window.confirm('Are you sure you want to end this conversation? A summary will be generated.')) {
      return;
    }

    setLoading(true);
    try {
      const response = await conversationAPI.end(conversation.id);
      setConversation(response.data);
      alert('Conversation ended! Summary has been generated.');
    } catch (err) {
      setError('Failed to end conversation');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const isConversationActive = conversation?.status === 'active';

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            {conversation?.title || 'New Conversation'}
          </h1>
          {conversation && (
            <p className="text-sm text-gray-500">
              {isConversationActive ? 'Active conversation' : 'Conversation ended'}
            </p>
          )}
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={handleStartNewConversation}
            className="btn-secondary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
          
          {conversation && isConversationActive && (
            <button
              onClick={handleEndConversation}
              className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200"
              disabled={loading}
            >
              <StopCircle className="w-4 h-4" />
              End Conversation
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 py-4 bg-gray-50">
        {loading ? (
          <LoadingSpinner message="Loading conversation..." />
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <MessageSquare className="w-16 h-16 text-gray-300 mb-4" />
            <h2 className="text-2xl font-semibold text-gray-700 mb-2">
              Start a new conversation
            </h2>
            <p className="text-gray-500">
              Ask me anything! I'm here to help you.
            </p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto">
            {messages.map((message, index) => (
              <MessageBubble key={message.id || index} message={message} />
            ))}
            
            {sending && (
              <div className="flex gap-3 mb-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-gray-200">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-600" />
                  <span className="text-gray-600">Thinking...</span>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="mx-6 mb-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Input Area */}
      <div className="bg-white border-t border-gray-200 px-6 py-4">
        <form onSubmit={handleSendMessage} className="max-w-3xl mx-auto">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={
                isConversationActive 
                  ? "Type your message..." 
                  : conversation 
                    ? "Conversation has ended" 
                    : "Type your message to start..."
              }
              disabled={sending || (conversation && !isConversationActive)}
              className="input-field flex-1"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || sending || (conversation && !isConversationActive)}
              className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Import missing icon


export default ChatInterface;
