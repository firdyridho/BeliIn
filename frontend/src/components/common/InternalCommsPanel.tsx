import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Send,
  Megaphone,
  Lock,
  MessageSquare,
  Check,
  CheckCheck,
  Users,
} from 'lucide-react';
import {
  internalCommsApi,
  InternalRecipientGroup,
  InternalThreadItem,
  InternalMessageItem,
} from '../../api/internalComms';
import { useAuthStore } from '../../store/authStore';
import { Skeleton, useToast, cn } from '../ui';

export const InternalCommsPanel: React.FC = () => {
  const { user } = useAuthStore();
  const toast = useToast();

  const [groups, setGroups] = useState<InternalRecipientGroup[]>([]);
  const [threads, setThreads] = useState<InternalThreadItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeThread, setActiveThread] = useState<InternalThreadItem | null>(null);
  const [messages, setMessages] = useState<InternalMessageItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Compose form
  const [targetRole, setTargetRole] = useState('');
  const [recipientUserId, setRecipientUserId] = useState<string>('');
  const [broadcast, setBroadcast] = useState(false);
  const [allowReply, setAllowReply] = useState(true);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sendingNew, setSendingNew] = useState(false);

  // Reply form
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  const loadInitial = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [recRes, thRes] = await Promise.all([
        internalCommsApi.getRecipients(),
        internalCommsApi.getThreads(),
      ]);
      const allowed = recRes.data.allowed_roles || [];
      setGroups(allowed);
      if (allowed.length > 0) {
        setTargetRole((prev) => prev || allowed[0].role);
      }
      const list = thRes.data || [];
      setThreads(list);
      setSelectedId((prev) => prev || (list[0]?.id ?? null));
    } catch {
      // silent
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id: number) => {
    try {
      const res = await internalCommsApi.getThreadDetail(id);
      setActiveThread(res.data.thread);
      setMessages(res.data.messages || []);
      setThreads((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...res.data.thread, unread_count: 0 } : t))
      );
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadInitial();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadInitial(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadInitial]);

  useEffect(() => {
    if (!selectedId) {
      setActiveThread(null);
      setMessages([]);
      return;
    }
    loadDetail(selectedId);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadDetail(selectedId);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [selectedId, loadDetail]);

  const currentGroup = groups.find((g) => g.role === targetRole);

  const handleSendNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRole || !subject.trim() || !body.trim()) return;
    if (!broadcast && !recipientUserId) {
      toast.error('Pilih penerima spesifik atau centang Broadcast.');
      return;
    }
    setSendingNew(true);
    try {
      const res = await internalCommsApi.send({
        target_role: targetRole,
        recipient_user_id: broadcast ? undefined : Number(recipientUserId),
        broadcast,
        subject: subject.trim(),
        body: body.trim(),
        allow_reply: allowReply,
      });
      toast.success(res.message || 'Pesan manajemen berhasil dikirim.');
      setSubject('');
      setBody('');
      if (res.data?.threads?.[0]?.id) {
        setSelectedId(res.data.threads[0].id);
      }
      loadInitial(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengirim pesan.');
    } finally {
      setSendingNew(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyBody.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const res = await internalCommsApi.reply(selectedId, replyBody.trim());
      setMessages((prev) => [...prev, res.data]);
      setReplyBody('');
      if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
      loadInitial(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Tidak dapat membalas pesan ini.');
    } finally {
      setSendingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compose Internal Message / Notification */}
      <form
        onSubmit={handleSendNew}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-brand-600" />
              <span>Kirim Pesan / Notifikasi Internal Manajemen</span>
            </h3>
            <p className="text-[11px] text-ink-secondary">
              Terpisah dari chat pembeli. Anda dapat menentukan apakah pesan ini bisa dibalas atau hanya pengumuman satu arah.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-ink-secondary mb-1">Role Tujuan</label>
            <select
              value={targetRole}
              onChange={(e) => {
                setTargetRole(e.target.value);
                setRecipientUserId('');
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {groups.map((g) => (
                <option key={g.role} value={g.role}>
                  {g.label} ({g.users.length})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-secondary mb-1">Penerima</label>
            <select
              value={recipientUserId}
              disabled={broadcast}
              onChange={(e) => setRecipientUserId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white disabled:bg-slate-100"
            >
              <option value="">-- Pilih Akun Tujuan --</option>
              {(currentGroup?.users || []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={broadcast}
                onChange={(e) => setBroadcast(e.target.checked)}
                className="rounded border-slate-300 text-brand-600"
              />
              <Users className="w-3.5 h-3.5 text-brand-600" />
              <span>Broadcast ke semua {currentGroup?.label}</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={allowReply}
                onChange={(e) => setAllowReply(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              <span>Izinkan penerima membalas (2 arah)</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Judul / Perihal pesan..."
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <input
            type="text"
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Isi pesan atau pemberitahuan..."
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-ink-secondary">
            Mode saat ini:{' '}
            <strong className={allowReply ? 'text-emerald-700' : 'text-amber-700'}>
              {allowReply ? 'Chat 2 Arah (Bisa Dibalas)' : 'Pengumuman 1 Arah (Tidak Bisa Dibalas)'}
            </strong>
          </span>
          <button
            type="submit"
            disabled={sendingNew || groups.length === 0}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sendingNew ? 'Mengirim...' : 'Kirim Pesan Internal'}</span>
          </button>
        </div>
      </form>

      {/* Threads & Message Reader */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[460px]">
        <div className="md:col-span-4 border-r border-slate-200 flex flex-col min-h-0 overflow-hidden bg-slate-50/40">
          <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
            <span className="text-xs font-extrabold text-ink-primary">Kotak Masuk Internal</span>
            <span className="text-[11px] text-ink-secondary">{threads.length} pesan</span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
            {threads.length === 0 ? (
              <p className="p-6 text-center text-xs text-ink-secondary">Belum ada pesan internal.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={cn(
                    'w-full text-left px-4 py-3 transition-colors',
                    selectedId === t.id ? 'bg-brand-50 border-l-4 border-l-brand-600' : 'hover:bg-white'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-primary truncate">{t.subject}</span>
                    {t.unread_count > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-bold">
                        {t.unread_count}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-brand-700 font-semibold truncate mt-0.5">
                    {t.peer_name} • {t.peer_role_label}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-[11px] text-ink-secondary truncate">{t.last_message_preview}</p>
                    {!t.allow_reply && (
                      <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="md:col-span-8 flex flex-col min-h-0 overflow-hidden bg-slate-50/20">
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-ink-secondary">
              <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
              Pilih salah satu pesan internal di sebelah kiri.
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-ink-primary truncate">
                    {activeThread.subject}
                  </h4>
                  <p className="text-[11px] text-ink-secondary">
                    {activeThread.peer_name} ({activeThread.peer_role_label})
                  </p>
                </div>
                <span
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0',
                    activeThread.allow_reply
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  )}
                >
                  {activeThread.allow_reply ? 'Bisa Dibalas' : '1 Arah (Pengumuman)'}
                </span>
              </div>

              <div ref={feedRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => {
                  const isMine = m.sender_id === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={cn('flex flex-col max-w-[82%]', isMine ? 'ml-auto items-end' : 'items-start')}
                    >
                      <div
                        className={cn(
                          'px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs',
                          isMine
                            ? 'bg-brand-600 text-white rounded-br-sm'
                            : 'bg-white text-ink-primary border border-slate-200 rounded-bl-sm'
                        )}
                      >
                        {!isMine && (
                          <p className="text-[10px] font-bold text-brand-700 mb-0.5">
                            {m.sender_name} ({m.sender_role})
                          </p>
                        )}
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        <div className={cn('mt-1 flex items-center justify-end gap-1 text-[10px]', isMine ? 'text-blue-100' : 'text-slate-400')}>
                          <span>
                            {m.created_at
                              ? new Date(m.created_at).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                          {isMine &&
                            (m.delivery_status === 'read' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-cyan-200" />
                            ) : m.delivery_status === 'delivered' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-white/75" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-white/70" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeThread.can_reply ? (
                <form
                  onSubmit={handleReply}
                  className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Tulis balasan Anda..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                  />
                  <button
                    type="submit"
                    disabled={!replyBody.trim() || sendingReply}
                    className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    Balas
                  </button>
                </form>
              ) : (
                <div className="px-4 py-3 border-t border-slate-200 bg-amber-50/70 text-amber-800 text-xs font-semibold flex items-center justify-center gap-2 shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Pesan ini bersifat pemberitahuan satu arah dan tidak dapat dibalas.</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
