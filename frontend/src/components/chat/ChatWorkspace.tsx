import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  Check,
  CheckCheck,
  MessageCircle,
  Store,
  Headphones,
  User,
  ArrowLeft,
} from 'lucide-react';
import { chatApi, ChatConversationItem, ChatMessageItem } from '../../api/chat';
import { useAuthStore } from '../../store/authStore';
import { formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { Skeleton, cn } from '../ui';

interface ChatWorkspaceProps {
  scope?: 'all' | 'buyer' | 'seller' | 'moderator';
  initialConversationId?: number | null;
  attachedProductId?: number | null;
  emptyTitle?: string;
  emptyDescription?: string;
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  scope = 'all',
  initialConversationId = null,
  attachedProductId = null,
  emptyTitle = 'Belum Ada Percakapan',
  emptyDescription = 'Pilih toko atau buka Help Center untuk mulai chat secara realtime.',
}) => {
  const { user } = useAuthStore();
  const [conversations, setConversations] = useState<ChatConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialConversationId);
  const [activeConv, setActiveConv] = useState<ChatConversationItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [inputBody, setInputBody] = useState('');
  const [sending, setSending] = useState(false);
  const [productContextId, setProductContextId] = useState<number | null>(attachedProductId);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const prevMsgCountRef = useRef<number>(0);
  const forceScrollRef = useRef<boolean>(true);

  useEffect(() => {
    if (initialConversationId) setSelectedId(initialConversationId);
  }, [initialConversationId]);

  useEffect(() => {
    setProductContextId(attachedProductId);
  }, [attachedProductId]);

  const loadConversations = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingList(true);
      try {
        const res = await chatApi.getConversations(scope);
        const list = res.data || [];
        setConversations(list);
        if (!selectedId && list.length > 0 && !initialConversationId) {
          setSelectedId(list[0].id);
        }
      } catch {
        // silent on background poll
      } finally {
        if (!silent) setLoadingList(false);
      }
    },
    [scope, selectedId, initialConversationId]
  );

  const loadConversationDetail = useCallback(
    async (convId: number, silent = false) => {
      if (!silent) setLoadingChat(true);
      try {
        const res = await chatApi.getConversationDetail(convId);
        setActiveConv(res.data.conversation);
        setMessages(res.data.messages || []);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, ...res.data.conversation, unread_count: 0 } : c))
        );
      } catch {
        // ignore
      } finally {
        if (!silent) setLoadingChat(false);
      }
    },
    []
  );

  useEffect(() => {
    loadConversations();
    const listPoll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadConversations(true);
      }
    }, 4000);
    return () => window.clearInterval(listPoll);
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId) {
      setActiveConv(null);
      setMessages([]);
      return;
    }
    forceScrollRef.current = true;
    prevMsgCountRef.current = 0;
    loadConversationDetail(selectedId);
    const msgPoll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadConversationDetail(selectedId, true);
      }
    }, 2500);
    return () => window.clearInterval(msgPoll);
  }, [selectedId, loadConversationDetail]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;

    const hasNewMessages = messages.length > prevMsgCountRef.current;
    prevMsgCountRef.current = messages.length;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distanceFromBottom < 140;

    if (forceScrollRef.current || (hasNewMessages && isNearBottom)) {
      el.scrollTop = el.scrollHeight;
      forceScrollRef.current = false;
    }
  }, [messages.length, activeConv?.peer_is_typing]);

  const handleTypingChange = (val: string) => {
    setInputBody(val);
    if (!selectedId) return;

    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    chatApi.setTyping(selectedId, val.trim().length > 0).catch(() => {});

    typingTimeoutRef.current = window.setTimeout(() => {
      chatApi.setTyping(selectedId, false).catch(() => {});
    }, 3000);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !inputBody.trim() || sending) return;
    setSending(true);
    forceScrollRef.current = true;
    try {
      const res = await chatApi.sendMessage(selectedId, {
        body: inputBody.trim(),
        product_id: productContextId || undefined,
      });
      setMessages((prev) => [...prev, res.data]);
      setInputBody('');
      setProductContextId(null);
      chatApi.setTyping(selectedId, false).catch(() => {});
      loadConversations(true);
    } finally {
      setSending(false);
    }
  };

  const renderTicks = (msg: ChatMessageItem) => {
    if (msg.sender_id !== user?.id) return null;
    if (msg.delivery_status === 'read') {
      return (
        <span title="Dibaca" className="inline-flex items-center">
          <CheckCheck className="w-3.5 h-3.5 text-cyan-200" />
        </span>
      );
    }
    if (msg.delivery_status === 'delivered') {
      return (
        <span title="Terkirim ke perangkat" className="inline-flex items-center">
          <CheckCheck className="w-3.5 h-3.5 text-white/75" />
        </span>
      );
    }
    return (
      <span title="Terkirim ke server" className="inline-flex items-center">
        <Check className="w-3.5 h-3.5 text-white/70" />
      </span>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[560px] sm:h-[600px] max-h-[78vh]">
      {/* Left: Conversation List */}
      <div
        className={cn(
          'md:col-span-4 border-r border-slate-200 flex flex-col min-h-0 overflow-hidden bg-slate-50/50',
          selectedId ? 'hidden md:flex' : 'flex'
        )}
      >
        <div className="px-4 py-3.5 border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
          <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-brand-600" />
            <span>Daftar Percakapan</span>
          </h3>
          <span className="text-[11px] font-semibold text-ink-secondary">
            {conversations.length} chat
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
          {loadingList ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3 rounded" />
                    <Skeleton className="h-3 w-full rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center space-y-2 my-auto">
              <MessageCircle className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-ink-primary">{emptyTitle}</p>
              <p className="text-[11px] text-ink-secondary">{emptyDescription}</p>
            </div>
          ) : (
            conversations.map((conv) => {
              const active = conv.id === selectedId;
              const isSupport = conv.conversation_type === 'support_moderator';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={cn(
                    'w-full text-left px-4 py-3 flex items-start gap-3 transition-colors',
                    active ? 'bg-brand-50/80 border-l-4 border-l-brand-600' : 'hover:bg-white'
                  )}
                >
                  <div className="relative shrink-0">
                    <div
                      className={cn(
                        'w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs',
                        isSupport
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-brand-100 text-brand-700'
                      )}
                    >
                      {isSupport ? (
                        <Headphones className="w-4 h-4" />
                      ) : conv.conversation_type === 'buyer_seller' ? (
                        <Store className="w-4 h-4" />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>
                    {conv.peer_online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-ink-primary truncate">{conv.peer_name}</p>
                      {conv.unread_count > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-extrabold">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-secondary truncate mt-0.5">
                      {conv.peer_is_typing ? (
                        <span className="text-emerald-600 font-semibold italic">
                          sedang mengetik...
                        </span>
                      ) : (
                        conv.last_message_preview || conv.subject || 'Mulai percakapan...'
                      )}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Active Chat Room */}
      <div
        className={cn(
          'md:col-span-8 flex flex-col min-h-0 overflow-hidden bg-slate-50/30',
          !selectedId ? 'hidden md:flex' : 'flex'
        )}
      >
        {!selectedId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
            <MessageCircle className="w-10 h-10 text-slate-300" />
            <p className="text-sm font-bold text-ink-primary">Pilih Percakapan</p>
            <p className="text-xs text-ink-secondary max-w-xs">
              Klik salah satu percakapan di sebelah kiri untuk melihat pesan dan membalas secara realtime.
            </p>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center shrink-0">
                  {activeConv?.conversation_type === 'support_moderator' ? (
                    <Headphones className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <Store className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-ink-primary truncate">
                    {activeConv?.peer_name || 'Memuat...'}
                  </p>
                  <p className="text-[11px] flex items-center gap-1.5">
                    {activeConv?.peer_is_typing ? (
                      <span className="text-emerald-600 font-semibold animate-pulse">
                        sedang mengetik...
                      </span>
                    ) : activeConv?.peer_online ? (
                      <span className="text-emerald-600 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                        Online
                      </span>
                    ) : (
                      <span className="text-ink-secondary">
                        {activeConv?.conversation_type === 'support_moderator'
                          ? 'Support Moderator BeliIn'
                          : 'Chat Realtime BeliIn'}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages Feed */}
            <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
              {loadingChat ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-2/3 rounded-2xl" />
                  <Skeleton className="h-12 w-1/2 rounded-2xl ml-auto" />
                  <Skeleton className="h-16 w-3/4 rounded-2xl" />
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-10 text-xs text-ink-secondary">
                  Belum ada pesan. Kirim sapaan pertama Anda!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={cn('flex flex-col max-w-[82%]', isMine ? 'ml-auto items-end' : 'items-start')}
                    >
                      {msg.product && (
                        <Link
                          to={`/products/${msg.product.slug}`}
                          className="mb-1.5 flex items-center gap-2.5 p-2 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-brand-300 transition-colors max-w-xs"
                        >
                          {msg.product.image && (
                            <img
                              src={resolveMediaUrl(msg.product.image)}
                              alt={msg.product.name}
                              className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-ink-primary truncate">
                              {msg.product.name}
                            </p>
                            {msg.product.price !== undefined && (
                              <p className="text-[11px] font-extrabold text-brand-700">
                                {formatRupiah(msg.product.price)}
                              </p>
                            )}
                          </div>
                        </Link>
                      )}

                      <div
                        className={cn(
                          'px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-2xs',
                          isMine
                            ? 'bg-brand-600 text-white rounded-br-sm'
                            : 'bg-white text-ink-primary border border-slate-200 rounded-bl-sm'
                        )}
                      >
                        {!isMine && msg.sender_name && (
                          <p className="text-[10px] font-bold text-brand-600 mb-0.5">
                            {msg.sender_name}
                            {msg.sender_role === 'moderator' ? ' • Moderator' : ''}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        <div
                          className={cn(
                            'mt-1 flex items-center justify-end gap-1 text-[10px]',
                            isMine ? 'text-blue-100' : 'text-slate-400'
                          )}
                        >
                          <span>
                            {msg.created_at
                              ? new Date(msg.created_at).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                          {renderTicks(msg)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Animated Typing Bubble */}
              {activeConv?.peer_is_typing && (
                <div className="flex items-start">
                  <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white border border-slate-200 shadow-2xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={inputBody}
                onChange={(e) => handleTypingChange(e.target.value)}
                placeholder="Tulis pesan Anda..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
              <button
                type="submit"
                disabled={!inputBody.trim() || sending}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
