import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { MessageCircle, Headphones, ShieldCheck } from 'lucide-react';
import { chatApi } from '../api/chat';
import { useAuthStore } from '../store/authStore';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { Skeleton } from '../components/ui';

export const ChatPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const [initialConvId, setInitialConvId] = useState<number | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);

  const storeIdParam = searchParams.get('store_id');
  const productIdParam = searchParams.get('product_id');
  const supportParam = searchParams.get('support');

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!storeIdParam && !supportParam) return;

    setBootstrapping(true);
    chatApi
      .startOrGet(
        supportParam
          ? { conversation_type: 'support_moderator', subject: 'Bantuan Help Center' }
          : { conversation_type: 'buyer_seller', store_id: Number(storeIdParam) }
      )
      .then((res) => {
        setInitialConvId(res.data.id);
      })
      .catch(() => {})
      .finally(() => setBootstrapping(false));
  }, [isAuthenticated, storeIdParam, supportParam]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
          <MessageCircle className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-extrabold text-ink-primary">Masuk untuk Membuka Chat</h1>
        <p className="text-xs sm:text-sm text-ink-secondary">
          Silakan login terlebih dahulu untuk chat langsung dengan penjual atau Moderator Help Center.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
        >
          Masuk Sekarang
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary flex items-center gap-2">
            <MessageCircle className="w-6 h-6 text-brand-600" />
            <span>Pesan & Live Chat BeliIn</span>
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Terhubung realtime dengan penjual dan Moderator Help Center dengan status baca centang biru.
          </p>
        </div>
        <Link
          to="/help"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors"
        >
          <Headphones className="w-4 h-4" />
          <span>Help Center Moderator</span>
        </Link>
      </div>

      {bootstrapping ? (
        <Skeleton className="h-[540px] w-full rounded-2xl" />
      ) : (
        <ChatWorkspace
          scope="all"
          initialConversationId={initialConvId}
          attachedProductId={productIdParam ? Number(productIdParam) : null}
        />
      )}

      <div className="flex items-center gap-2 text-[11px] text-ink-secondary">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          Demi keamanan, selesaikan selalu pembayaran dan pengajuan retur melalui sistem resmi BeliIn.
        </span>
      </div>
    </div>
  );
};
