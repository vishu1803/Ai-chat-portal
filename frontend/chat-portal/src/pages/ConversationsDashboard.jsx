import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ConversationCard from '../components/ConversationCard';
import SearchBar from '../components/SearchBar';
import LoadingSpinner from '../components/LoadingSpinner';
import { conversationAPI } from '../services/api';
import { Filter } from 'lucide-react';

const ConversationsDashboard = () => {
  const navigate = useNavigate();
  
  const [conversations, setConversations] = useState([]);
  const [filteredConversations, setFilteredConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    filterConversations();
  }, [searchQuery, statusFilter, conversations]);

  const loadConversations = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await conversationAPI.getAll();
      setConversations(response.data.results || response.data);
    } catch (err) {
      setError('Failed to load conversations');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filterConversations = () => {
    let filtered = [...conversations];

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(conv => conv.status === statusFilter);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(conv =>
        conv.title?.toLowerCase().includes(query) ||
        conv.summary?.toLowerCase().includes(query) ||
        conv.key_topics?.some(topic => topic.toLowerCase().includes(query))
      );
    }

    setFilteredConversations(filtered);
  };

  const handleConversationClick = (conversation) => {
    navigate(`/chat/${conversation.id}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Your Conversations
        </h1>
        <p className="text-gray-600">
          Browse and search through your chat history
        </p>
      </div>

      {/* Filters and Search */}
      <div className="bg-white rounded-lg shadow-md p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search conversations by title, summary, or topics..."
          />
          
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-500" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">All Conversations</option>
              <option value="active">Active Only</option>
              <option value="ended">Ended Only</option>
            </select>
          </div>
        </div>
        
        <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
          <span>
            Showing {filteredConversations.length} of {conversations.length} conversations
          </span>
        </div>
      </div>

      {/* Conversations Grid */}
      {loading ? (
        <LoadingSpinner message="Loading conversations..." />
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-red-600 mb-4">{error}</p>
          <button onClick={loadConversations} className="btn-primary">
            Try Again
          </button>
        </div>
      ) : filteredConversations.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-600 mb-4">
            {searchQuery || statusFilter !== 'all'
              ? 'No conversations found matching your filters'
              : 'No conversations yet. Start a new chat!'}
          </p>
          <button
            onClick={() => navigate('/chat')}
            className="btn-primary"
          >
            Start New Conversation
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredConversations.map((conversation) => (
            <ConversationCard
              key={conversation.id}
              conversation={conversation}
              onClick={() => handleConversationClick(conversation)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default ConversationsDashboard;
