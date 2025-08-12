import { useEffect } from 'react';
import { useChatStore } from '../model/store';
import { useSendMessageMutation } from '../api';
import { useThreadMessagesQuery, useThreadsQuery } from '@/features/thread';
import { getEncoding } from 'js-tiktoken';

export const useChatViewModel = (threadId?: string) => {
    const { messages, currentThreadId, loading, setCurrentThreadId, clearMessages } = useChatStore();
    const encoding = getEncoding('o200k_base');
    const RATE_LIMIT = 2000000;

    const sendMessageMutation = useSendMessageMutation();
    const threadMessagesQuery = useThreadMessagesQuery(threadId);
    useThreadsQuery();

    // Update current thread and clear messages when threadId changes
    useEffect(() => {
        if (threadId) {
            setCurrentThreadId(threadId);
        } else {
            clearMessages();
            setCurrentThreadId(undefined);
        }
    }, [threadId, setCurrentThreadId, clearMessages]);

    const handleSendMessage = async (content: string): Promise<string | undefined> => {
        // 이전 메시지까지 합산
        const historyTokens = messages.reduce((sum, msg) => sum + encoding.encode(msg.content).length, 0);
        const currentTokens = encoding.encode(content).length;
        const totalTokens = historyTokens + currentTokens;

        if (totalTokens > RATE_LIMIT) {
            console.error(`Message exceeds max token limit of 2000000`);
            return;
        }

        try {
            const result = await sendMessageMutation.mutateAsync({
                content,
                threadId: currentThreadId,
            });

            return result;
        } catch (error) {
            console.error('Failed to send message:', error);
            return undefined;
        }
    };

    return {
        messages,
        currentThreadId,
        loading: loading || sendMessageMutation.isPending || threadMessagesQuery.isLoading,
        handleSendMessage,
        isError: sendMessageMutation.isError || threadMessagesQuery.isError,
        error: sendMessageMutation.error || threadMessagesQuery.error,
    };
};
