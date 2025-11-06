import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, ExternalLink, TrendingUp } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { conversationAPI } from '../services/api';
import { formatDate } from '../utils/dateFormat';

const ConversationIntelligence = () => {
  const navigate = useNavigate();
  
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const exampleQueries = [
    "What topics have I discussed the most?",
    "What were my recent conversations about?",
    "Did I discuss any action items or tasks?",
    "What conversations did I have about Python?",
    "Summarize my most recent ended conversations",
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await conversationAPI.queryPast(query);
      setResult(response.data);
    } catch (err) {
      setError('Failed to query conversations. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleExampleClick = (exampleQuery) => {
    setQuery(exampleQuery);
  };

  const handleConversationClick = (conversationId) => {
    navigate(`/chat/${conversationId}`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-center gap-2 mb-4">
          <Sparkles className="w-8 h-8 text-primary-600" />
          <h1 className="text-3xl font-bold text-gray-900">
            Conversation Intelligence
          </h1>
        </div>
        <p className="text-gray-600">
          Ask questions about your past conversations and get intelligent insights
        </p>
      </div>

      {/* Search Form */}
      <div className="card mb-8">
        <form onSubmit={handleSubmit}>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask about your conversations..."
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                disabled={loading}
              />
            </div>
            <button
              type="submit"
              disabled={!query.trim() || loading}
              className="btn-primary px-6 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>
        </form>

        {/* Example Queries */}
        <div className="mt-4">
          <p className="text-sm text-gray-600 mb-2">Try asking:</p>
          <div className="flex flex-wrap gap-2">
            {exampleQueries.map((example, index) => (
              <button
                key={index}
                onClick={() => handleExampleClick(example)}
                className="text-sm text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-3 py-1 rounded-full transition-colors"
                disabled={loading}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && <LoadingSpinner message="Analyzing your conversations..." />}

      {/* Error State */}
      {error && (
        <div className="card bg-red-50 border border-red-200">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <div className="space-y-6">
          {/* AI Answer */}
          <div className="card bg-gradient-to-br from-primary-50 to-blue-50 border border-primary-200">
            <div className="flex items-start gap-3 mb-3">
              <Sparkles className="w-6 h-6 text-primary-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-gray-900 mb-2">
                  AI Analysis
                </h2>
                <div className="prose prose-sm max-w-none">
                  <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                    {result.answer}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Relevant Conversations */}
          {result.relevant_conversations && result.relevant_conversations.length > 0 && (
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-primary-600" />
                <h2 className="text-lg font-semibold text-gray-900">
                  Related Conversations
                </h2>
              </div>
              
              <div className="space-y-3">
                {result.relevant_conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:shadow-md transition-all cursor-pointer"
                    onClick={() => handleConversationClick(conv.id)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-medium text-gray-900">
                        {conv.title || 'Untitled Conversation'}
                      </h3>
                      <ExternalLink className="w-4 h-4 text-gray-400" />
                    </div>
                    
                    {conv.summary && (
                      <p className="text-sm text-gray-600 mb-2 line-clamp-2">
                        {conv.summary}
                      </p>
                    )}
                    
                    <div className="flex items-center justify-between">
                      {conv.key_topics && conv.key_topics.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {conv.key_topics.slice(0, 3).map((topic, index) => (
                            <span
                              key={index}
                              className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      )}
                      
                      {conv.similarity_score !== undefined && (
                        <span className="text-xs text-gray-500">
                          {Math.round(conv.similarity_score * 100)}% relevant
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!result && !loading && !error && (
        <div className="text-center py-12">
          <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">
            Enter a query above to search through your conversations
          </p>
        </div>
      )}
    </div>
  );
};

export default ConversationIntelligence;
