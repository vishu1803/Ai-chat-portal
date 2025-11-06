import requests
import os
from typing import List, Dict, Optional
from sentence_transformers import SentenceTransformer
import numpy as np
from django.conf import settings


class AIService:
    """Service class for AI operations using LM Studio"""
    
    def __init__(self):
        self.lm_studio_url = os.getenv('LM_STUDIO_URL', 'http://localhost:1234/v1/chat/completions')
        self.embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
    
    def chat(self, messages: List[Dict[str, str]], max_tokens: int = 500) -> str:
        """
        Send chat messages to LM Studio and get response
        
        Args:
            messages: List of message dicts with 'role' and 'content'
            max_tokens: Maximum tokens in response
            
        Returns:
            AI response text
        """
        try:
            payload = {
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": max_tokens,
                "stream": False
            }
            
            response = requests.post(
                self.lm_studio_url,
                json=payload,
                timeout=60
            )
            response.raise_for_status()
            
            data = response.json()
            return data['choices'][0]['message']['content']
            
        except requests.exceptions.RequestException as e:
            return f"Error connecting to LM Studio: {str(e)}"
        except (KeyError, IndexError) as e:
            return f"Error parsing LM Studio response: {str(e)}"
    
    def generate_summary(self, conversation_messages: List[Dict[str, str]]) -> str:
        """
        Generate a summary of the conversation
        
        Args:
            conversation_messages: List of all messages in conversation
            
        Returns:
            Summary text
        """
        # Format conversation for summarization
        conversation_text = "\n".join([
            f"{msg['sender']}: {msg['content']}" 
            for msg in conversation_messages
        ])
        
        prompt = f"""Please provide a concise summary of the following conversation. 
Include the main topics discussed and key points:

{conversation_text}

Summary:"""
        
        messages = [{"role": "user", "content": prompt}]
        return self.chat(messages, max_tokens=300)
    
    def analyze_conversation(self, conversation_messages: List[Dict[str, str]]) -> Dict:
        """
        Analyze conversation for sentiment, topics, and action items
        
        Args:
            conversation_messages: List of all messages
            
        Returns:
            Dict with sentiment, key_topics, and action_items
        """
        conversation_text = "\n".join([
            f"{msg['sender']}: {msg['content']}" 
            for msg in conversation_messages
        ])
        
        prompt = f"""Analyze the following conversation and provide:
1. Overall sentiment (positive/neutral/negative)
2. Key topics (list of 3-5 main topics)
3. Action items or decisions (if any)

Conversation:
{conversation_text}

Provide your analysis in this exact format:
SENTIMENT: [sentiment]
TOPICS: [topic1, topic2, topic3]
ACTIONS: [action1, action2]"""
        
        messages = [{"role": "user", "content": prompt}]
        response = self.chat(messages, max_tokens=400)
        
        # Parse the response
        analysis = {
            'sentiment': 'neutral',
            'key_topics': [],
            'action_items': []
        }
        
        try:
            lines = response.split('\n')
            for line in lines:
                if line.startswith('SENTIMENT:'):
                    analysis['sentiment'] = line.split(':', 1)[1].strip()
                elif line.startswith('TOPICS:'):
                    topics_str = line.split(':', 1)[1].strip()
                    analysis['key_topics'] = [t.strip() for t in topics_str.strip('[]').split(',')]
                elif line.startswith('ACTIONS:'):
                    actions_str = line.split(':', 1)[1].strip()
                    analysis['action_items'] = [a.strip() for a in actions_str.strip('[]').split(',')]
        except Exception:
            pass
        
        return analysis
    
    def generate_embedding(self, text: str) -> List[float]:
        """
        Generate embedding vector for text
        
        Args:
            text: Input text
            
        Returns:
            Embedding vector as list
        """
        embedding = self.embedding_model.encode(text)
        return embedding.tolist()
    
    def semantic_search(self, query: str, conversations: List[Dict]) -> List[Dict]:
        """
        Search conversations using semantic similarity
        
        Args:
            query: Search query
            conversations: List of conversation dicts with embeddings
            
        Returns:
            Sorted list of conversations by relevance
        """
        query_embedding = self.generate_embedding(query)
        
        # Calculate similarity scores
        scored_conversations = []
        for conv in conversations:
            if conv.get('embedding'):
                similarity = self._cosine_similarity(
                    query_embedding, 
                    conv['embedding']
                )
                conv['similarity_score'] = similarity
                scored_conversations.append(conv)
        
        # Sort by similarity
        scored_conversations.sort(key=lambda x: x['similarity_score'], reverse=True)
        return scored_conversations
    
    def query_past_conversations(self, query: str, relevant_conversations: List[Dict]) -> str:
        """
        Answer questions about past conversations
        
        Args:
            query: User's question
            relevant_conversations: List of relevant conversation data
            
        Returns:
            AI response about past conversations
        """
        # Format conversations as context
        context = "Here are the relevant past conversations:\n\n"
        for i, conv in enumerate(relevant_conversations[:3], 1):  # Limit to top 3
            context += f"Conversation {i} (Title: {conv.get('title', 'Untitled')}):\n"
            context += f"Summary: {conv.get('summary', 'No summary available')}\n"
            if conv.get('messages'):
                context += "Key messages:\n"
                for msg in conv['messages'][:5]:  # First 5 messages
                    context += f"- {msg['sender']}: {msg['content'][:100]}...\n"
            context += "\n"
        
        prompt = f"""{context}

Based on the above conversations, please answer this question:
{query}

Answer:"""
        
        messages = [{"role": "user", "content": prompt}]
        return self.chat(messages, max_tokens=500)
    
    @staticmethod
    def _cosine_similarity(vec1: List[float], vec2: List[float]) -> float:
        """Calculate cosine similarity between two vectors"""
        vec1_np = np.array(vec1)
        vec2_np = np.array(vec2)
        
        dot_product = np.dot(vec1_np, vec2_np)
        norm1 = np.linalg.norm(vec1_np)
        norm2 = np.linalg.norm(vec2_np)
        
        if norm1 == 0 or norm2 == 0:
            return 0.0
        
        return float(dot_product / (norm1 * norm2))
