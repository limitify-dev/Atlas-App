import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';

export interface Participant {
  id: string;
  name: string;
  avatar: string | null;
  role: string;
  displayRole?: string;
  userType: string | null;
  staff?: {
    staffRole: string;
    department: string | null;
  } | null;
  parent?: {
    relationship: string | null;
    children: {
      student: {
        firstName: string;
      };
    }[];
  } | null;
}

export interface LastMessage {
  id: string;
  content: string;
  type: string;
  senderId: string;
  senderName: string;
  createdAt: string;
  isRead?: boolean;
}

export interface Conversation {
  id: string;
  type: 'DIRECT' | 'GROUP' | 'CHANNEL';
  name?: string | null;
  description?: string | null;
  avatar?: string | null;
  isReadOnly?: boolean;
  memberCount?: number;
  members?: Participant[];
  status: string;
  lastMessageAt: string | null;
  createdAt: string;
  participant?: Participant;
  lastMessage: LastMessage | null;
  unreadCount: number;
  isMuted: boolean;
  canDelete?: boolean;
}

export interface Attachment {
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  type: 'IMAGE' | 'FILE' | 'AUDIO' | 'VIDEO';
  thumbnailUrl?: string;
  duration?: number;
}

export interface ReplyPreview {
  id: string;
  content: string;
  type: string;
  sender: { id: string; name: string };
}

export interface ChatMessage {
  _id: string;
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  type: string;
  metadata: Attachment | null;
  createdAt: string;
  updatedAt: string;
  sender: {
    id: string;
    name: string;
    avatar: string | null;
  };
  isRead?: boolean;
  replyToId?: string | null;
  replyTo?: ReplyPreview | null;
}

export interface Contact {
  id: string;
  name: string;
  avatar: string | null;
  role: string;
  displayRole?: string;
  userType: string | null;
  staff?: {
    staffRole: string;
    department: string | null;
  } | null;
  parent?: {
    relationship: string | null;
    children: {
      student: {
        firstName: string;
      };
    }[];
  } | null;
}

export const chatService = {
  async getConversations(page = 1, limit = 20) {
    return apiClient.get<{
      data: Conversation[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>(API_ENDPOINTS.chat.conversations, { page, limit });
  },

  async createGroup(data: {
    name: string;
    description?: string;
    participantIds: string[];
    sectionId?: string;
  }) {
    return apiClient.post<Conversation>(API_ENDPOINTS.chat.groups, data);
  },

  async createSectionGroup(sectionId: string) {
    return apiClient.post<Conversation>(API_ENDPOINTS.chat.sectionGroup, { sectionId });
  },

  async createChannel(data: { name: string; description?: string }) {
    return apiClient.post<Conversation>(API_ENDPOINTS.chat.channels, data);
  },

  async getSchoolChannel() {
    return apiClient.get<Conversation>(API_ENDPOINTS.chat.schoolChannel);
  },

  async addParticipants(groupId: string, participantIds: string[]) {
    return apiClient.post<Conversation>(`${API_ENDPOINTS.chat.groups}/${groupId}/participants`, {
      participantIds,
    });
  },

  async removeParticipant(groupId: string, userId: string) {
    return apiClient.delete(`${API_ENDPOINTS.chat.groups}/${groupId}/participants/${userId}`);
  },

  async getOrCreateConversation(participantId: string) {
    return apiClient.post<Conversation>(API_ENDPOINTS.chat.conversations, {
      participantId,
    });
  },

  async getConversationById(conversationId: string) {
    return apiClient.get<Conversation>(`${API_ENDPOINTS.chat.conversations}/${conversationId}`);
  },

  async deleteConversation(conversationId: string) {
    return apiClient.delete(`${API_ENDPOINTS.chat.conversations}/${conversationId}`);
  },

  async getMessages(conversationId: string, cursor?: string, limit = 50) {
    const params: Record<string, any> = { limit };
    if (cursor) params.cursor = cursor;
    return apiClient.get<{
      data: ChatMessage[];
      meta: { hasMore: boolean; nextCursor: string | null };
    }>(`${API_ENDPOINTS.chat.conversations}/${conversationId}/messages`, params);
  },

  async sendMessage(
    conversationId: string,
    content: string,
    type = 'TEXT',
    attachment?: Attachment,
    replyToId?: string
  ) {
    return apiClient.post<ChatMessage>(
      `${API_ENDPOINTS.chat.conversations}/${conversationId}/messages`,
      { content, type, attachment, replyToId }
    );
  },

  async deleteMessage(conversationId: string, messageId: string) {
    return apiClient.delete(
      `${API_ENDPOINTS.chat.conversations}/${conversationId}/messages/${messageId}`
    );
  },

  async uploadAttachment(conversationId: string, uri: string, fileName: string, mimeType: string) {
    const formData = new FormData();
    // @ts-ignore
    formData.append('file', { uri, name: fileName, type: mimeType });
    return apiClient.upload<Attachment>(
      `${API_ENDPOINTS.chat.conversations}/${conversationId}/attachments`,
      formData
    );
  },

  async markAsRead(conversationId: string) {
    return apiClient.patch(`${API_ENDPOINTS.chat.conversations}/${conversationId}/read`);
  },

  async getContacts() {
    return apiClient.get<Contact[]>(API_ENDPOINTS.chat.contacts);
  },

  async getUnreadCount() {
    return apiClient.get<{ unreadCount: number }>(API_ENDPOINTS.chat.unreadCount);
  },

  async registerPushToken(token: string, platform: 'EXPO' | 'FCM_WEB', deviceId?: string) {
    return apiClient.post(API_ENDPOINTS.push.register, {
      token,
      platform,
      deviceId,
    });
  },

  async unregisterPushToken(token: string) {
    return apiClient.delete(API_ENDPOINTS.push.unregister);
  },
};
