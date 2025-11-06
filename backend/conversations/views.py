from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from django.shortcuts import get_object_or_404
from django.db.models import Q

from .models import Conversation, Message
from .serializers import (
    ConversationListSerializer,
    ConversationDetailSerializer,
    ConversationCreateSerializer,
    MessageSerializer,
    MessageCreateSerializer,
    QueryPastConversationsSerializer
)
from .ai_service import AIService


class ConversationPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 50


class ConversationViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing conversations
    
    Provides CRUD operations for conversations:
    - list: Get all conversations with basic info
    - retrieve: Get specific conversation with full message history
    - create: Create new conversation
    - partial_update: Update conversation details
    """
    queryset = Conversation.objects.all()
    pagination_class = ConversationPagination
    
    def get_serializer_class(self):
        if self.action == 'list':
            return ConversationListSerializer
        elif self.action == 'create':
            return ConversationCreateSerializer
        return ConversationDetailSerializer
    
    def get_queryset(self):
        queryset = Conversation.objects.all()
        
        # Filter by status
        status_param = self.request.query_params.get('status', None)
        if status_param:
            queryset = queryset.filter(status=status_param)
        
        # Search by title or summary
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) | Q(summary__icontains=search)
            )
        
        return queryset
    
    def retrieve(self, request, *args, **kwargs):
        """Get specific conversation with all messages"""
        instance = self.get_object()
        serializer = ConversationDetailSerializer(instance)
        return Response(serializer.data)
    
    def create(self, request, *args, **kwargs):
        """Create a new conversation"""
        serializer = ConversationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        conversation = serializer.save()
        
        # Return detailed view of created conversation
        detail_serializer = ConversationDetailSerializer(conversation)
        return Response(
            detail_serializer.data,
            status=status.HTTP_201_CREATED
        )
    
    @action(detail=True, methods=['post'])
    def end(self, request, pk=None):
        """
        End a conversation and generate summary with AI analysis
        
        POST /api/conversations/{id}/end/
        """
        conversation = self.get_object()
        
        if conversation.status == 'ended':
            return Response(
                {'error': 'Conversation already ended'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get all messages for analysis
        messages = conversation.messages.all()
        message_data = [
            {'sender': msg.sender, 'content': msg.content}
            for msg in messages
        ]
        
        if not message_data:
            return Response(
                {'error': 'Cannot end conversation with no messages'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Generate summary and analysis using AI
        ai_service = AIService()
        
        try:
            # Generate summary
            summary = ai_service.generate_summary(message_data)
            conversation.summary = summary
            
            # Analyze conversation
            analysis = ai_service.analyze_conversation(message_data)
            conversation.sentiment = analysis.get('sentiment', 'neutral')
            conversation.key_topics = analysis.get('key_topics', [])
            conversation.action_items = analysis.get('action_items', [])
            
            # Generate embedding for semantic search
            full_text = " ".join([msg['content'] for msg in message_data])
            embedding = ai_service.generate_embedding(full_text)
            conversation.embedding = embedding
            
            # End the conversation
            conversation.end_conversation()
            
        except Exception as e:
            return Response(
                {'error': f'Error generating summary: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        
        serializer = ConversationDetailSerializer(conversation)
        return Response(serializer.data)
    
    @action(detail=False, methods=['post'])
    def send_message(self, request):
        """
        Send a message and get AI response
        
        POST /api/conversations/send_message/
        Body: {
            "conversation_id": 1,
            "content": "User message"
        }
        """
        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        conversation_id = serializer.validated_data['conversation_id']
        user_content = serializer.validated_data['content']
        
        conversation = get_object_or_404(Conversation, id=conversation_id)
        
        # Save user message
        user_message = Message.objects.create(
            conversation=conversation,
            content=user_content,
            sender='user'
        )
        
        # Get conversation history for context
        previous_messages = conversation.messages.order_by('timestamp')
        chat_history = [
            {"role": "user" if msg.sender == "user" else "assistant", "content": msg.content}
            for msg in previous_messages
        ]
        
        # Get AI response
        ai_service = AIService()
        try:
            ai_response = ai_service.chat(chat_history)
            
            # Save AI message
            ai_message = Message.objects.create(
                conversation=conversation,
                content=ai_response,
                sender='ai'
            )
            
            # Generate auto-title for first message
            if conversation.messages.count() == 2 and not conversation.title:
                title_prompt = [{
                    "role": "user",
                    "content": f"Generate a short, descriptive title (max 6 words) for a conversation that starts with: '{user_content[:100]}'"
                }]
                title = ai_service.chat(title_prompt, max_tokens=20)
                conversation.title = title.strip('"').strip("'")
                conversation.save()
            
            return Response({
                'user_message': MessageSerializer(user_message).data,
                'ai_message': MessageSerializer(ai_message).data,
                'conversation': ConversationDetailSerializer(conversation).data
            })
            
        except Exception as e:
            return Response(
                {'error': f'Error getting AI response: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['post'])
    def query_past(self, request):
        """
        Query AI about past conversations using semantic search
        
        POST /api/conversations/query_past/
        Body: {
            "query": "What did we discuss about Python?"
        }
        """
        serializer = QueryPastConversationsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        query = serializer.validated_data['query']
        
        # Get all ended conversations with embeddings
        conversations = Conversation.objects.filter(
            status='ended',
            embedding__isnull=False
        ).prefetch_related('messages')
        
        if not conversations.exists():
            return Response({
                'answer': 'No past conversations found to query.',
                'relevant_conversations': []
            })
        
        # Prepare conversation data for semantic search
        conv_data = []
        for conv in conversations:
            messages = list(conv.messages.values('sender', 'content', 'timestamp'))
            conv_data.append({
                'id': conv.id,
                'title': conv.title,
                'summary': conv.summary,
                'embedding': conv.embedding,
                'messages': messages,
                'key_topics': conv.key_topics,
                'start_timestamp': conv.start_timestamp
            })
        
        # Perform semantic search and get AI answer
        ai_service = AIService()
        try:
            # Find relevant conversations
            relevant_convs = ai_service.semantic_search(query, conv_data)
            
            # Get AI answer based on relevant conversations
            answer = ai_service.query_past_conversations(query, relevant_convs[:5])
            
            # Format response
            return Response({
                'query': query,
                'answer': answer,
                'relevant_conversations': [
                    {
                        'id': conv['id'],
                        'title': conv['title'],
                        'summary': conv['summary'],
                        'similarity_score': conv.get('similarity_score', 0),
                        'key_topics': conv.get('key_topics', [])
                    }
                    for conv in relevant_convs[:5]
                ]
            })
            
        except Exception as e:
            return Response(
                {'error': f'Error querying conversations: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
