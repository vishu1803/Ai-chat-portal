import React from 'react';
import { MessageSquare, Clock, CheckCircle } from 'lucide-react';
import { formatDate, formatTimeAgo } from '../utils/dateFormat';

const ConversationCard = ({ conversation, onClick }) => {
  return (
    <div
      onClick={onClick}
      className="card hover:shadow-lg transition-shadow cursor-pointer border border-gray-200"
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-semibold text-lg text-gray-900 line-clamp-1">
          {conversation.title || 'Untitled Conversation'}
        </h3>
        <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
          conversation.status === 'active' 
            ? 'bg-green-100 text-green-700' 
            : 'bg-gray-100 text-gray-700'
        }`}>
          {conversation.status === 'active' ? (
            <>
              <Clock className="w-3 h-3" />
              Active
            </>
          ) : (
            <>
              <CheckCircle className="w-3 h-3" />
              Ended
            </>
          )}
        </span>
      </div>
      
      {conversation.summary && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">
          {conversation.summary}
        </p>
      )}
      
      {conversation.last_message && (
        <p className="text-sm text-gray-500 mb-3 line-clamp-1">
          <span className="font-medium">
            {conversation.last_message.sender === 'user' ? 'You' : 'AI'}:
          </span>{' '}
          {conversation.last_message.content}
        </p>
      )}
      
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-1">
          <MessageSquare className="w-4 h-4" />
          <span>{conversation.message_count || 0} messages</span>
        </div>
        <span>{formatTimeAgo(conversation.created_at)}</span>
      </div>
      
      {conversation.key_topics && conversation.key_topics.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-3">
          {conversation.key_topics.slice(0, 3).map((topic, index) => (
            <span
              key={index}
              className="text-xs bg-primary-50 text-primary-700 px-2 py-1 rounded"
            >
              {topic}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default ConversationCard;
