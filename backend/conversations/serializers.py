from rest_framework import serializers
from .models import Conversation, Message


class MessageSerializer(serializers.ModelSerializer):
    """Serializer for Message model"""
    
    class Meta:
        model = Message
        fields = ['id', 'content', 'sender', 'timestamp', 'created_at']
        read_only_fields = ['id', 'timestamp', 'created_at']


class ConversationDetailSerializer(serializers.ModelSerializer):
    """Serializer for detailed conversation view with all messages"""
    messages = MessageSerializer(many=True, read_only=True)
    message_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Conversation
        fields = [
            'id', 'title', 'start_timestamp', 'end_timestamp', 
            'status', 'summary', 'key_topics', 'sentiment', 
            'action_items', 'message_count', 'messages',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'start_timestamp', 'end_timestamp', 
            'created_at', 'updated_at'
        ]
    
    def get_message_count(self, obj):
        return obj.messages.count()


class ConversationListSerializer(serializers.ModelSerializer):
    """Serializer for conversation list view (basic info only)"""
    message_count = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    
    class Meta:
        model = Conversation
        fields = [
            'id', 'title', 'start_timestamp', 'end_timestamp',
            'status', 'summary', 'message_count', 'last_message',
            'created_at'
        ]
        read_only_fields = ['id', 'start_timestamp', 'created_at']
    
    def get_message_count(self, obj):
        return obj.messages.count()
    
    def get_last_message(self, obj):
        last_msg = obj.messages.last()
        if last_msg:
            return {
                'content': last_msg.content[:100] + '...' if len(last_msg.content) > 100 else last_msg.content,
                'sender': last_msg.sender,
                'timestamp': last_msg.timestamp
            }
        return None


class ConversationCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new conversations"""
    
    class Meta:
        model = Conversation
        fields = ['title']
    
    def create(self, validated_data):
        # Set default title if not provided
        if not validated_data.get('title'):
            validated_data['title'] = f"Conversation {Conversation.objects.count() + 1}"
        return super().create(validated_data)


class MessageCreateSerializer(serializers.Serializer):
    """Serializer for creating messages and getting AI responses"""
    conversation_id = serializers.IntegerField()
    content = serializers.CharField()
    
    def validate_conversation_id(self, value):
        try:
            conversation = Conversation.objects.get(id=value)
            if conversation.status == 'ended':
                raise serializers.ValidationError("Cannot send messages to ended conversations")
        except Conversation.DoesNotExist:
            raise serializers.ValidationError("Conversation not found")
        return value


class QueryPastConversationsSerializer(serializers.Serializer):
    """Serializer for querying past conversations"""
    query = serializers.CharField(max_length=500)
