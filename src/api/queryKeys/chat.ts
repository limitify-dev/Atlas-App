export const chatQueryKeys = {
  root: (userId?: string | null) => ['chat', userId || 'anonymous'] as const,
  conversations: (userId?: string | null) =>
    [...chatQueryKeys.root(userId), 'conversations'] as const,
  unreadCount: (userId?: string | null) => [...chatQueryKeys.root(userId), 'unread-count'] as const,
  conversation: (userId: string | null | undefined, conversationId: string) =>
    [...chatQueryKeys.root(userId), 'conversation', conversationId] as const,
  messages: (userId: string | null | undefined, conversationId: string) =>
    [...chatQueryKeys.root(userId), 'messages', conversationId] as const,
};
