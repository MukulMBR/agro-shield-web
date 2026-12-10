import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, MessageCircle, RotateCcw, Star, XCircle } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import { useInventory } from '../context/InventoryContext';
import { useCart } from '../context/CartContext';
import { canCustomerUpdateOrder, sanitizeSafeUrl } from '../utils/security';
import { OrderStatusBadge, OrderStatusTimeline } from './OrderStatusTimeline';

export function CustomerOrdersList({
  onAfterReorder,
  compact = false,
}: {
  onAfterReorder?: () => void;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const {
    orders,
    cancelMyOrder,
    confirmMyOrderDelivered,
    submitOrderReview,
  } = useCustomer();
  const { activeProducts } = useInventory();
  const { addItem } = useCart();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, number>>({});
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, string>>({});

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-medium text-slate-600">
        {isTe
          ? 'ఇంకా ఎటువంటి ఆర్డర్లు లేవు. ఆర్డర్ చేసిన వెంటనే ఇక్కడ కనిపిస్తుంది.'
          : 'No orders placed yet. Your confirmed orders and live delivery status will appear here.'}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          {actionError}
        </div>
      )}

      {orders.map((ord) => {
        const isBusy = busyId === ord.id;
        const canCancel = canCustomerUpdateOrder(ord.status, 'cancel');
        const canConfirmReceived = canCustomerUpdateOrder(ord.status, 'confirm_delivery');
        const canReview = canCustomerUpdateOrder(ord.status, 'review') && !ord.customerRating;
        const draftRating = ratingDrafts[ord.id] ?? 5;
        const draftText = reviewDrafts[ord.id] ?? '';
        const safeWa = sanitizeSafeUrl(ord.whatsappUrl);

        return (
          <div
            key={ord.id}
            className="rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-3.5 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono-tech font-extrabold text-[#1B4332]">#{ord.id}</span>
                <span className="text-[10px] font-semibold text-slate-500">
                  {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <OrderStatusBadge status={ord.status} isTe={isTe} />
            </div>

            {!compact && <OrderStatusTimeline status={ord.status} isTe={isTe} />}

            {ord.adminNote && (
              <div className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-900">
                {isTe ? 'స్టోర్ నోట్:' : 'Store Note:'} {ord.adminNote}
              </div>
            )}

            <div className="space-y-0.5 text-slate-700">
              {ord.items.map((it, idx) => (
                <div key={`${it.productId}-${idx}`} className="flex justify-between">
                  <span className="truncate pr-2">
                    {isTe ? it.nameTe : it.nameEn} ({it.sizeLabel}) × {it.quantity}
                  </span>
                  <span className="font-mono-tech font-bold shrink-0">
                    ₹{it.priceInr * it.quantity}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/70 pt-2">
              <div>
                <div className="font-extrabold text-slate-900">
                  {isTe ? 'మొత్తం' : 'Total'}: ₹{ord.totalPayable}
                </div>
                <div className="text-[11px] text-slate-600">
                  {ord.fulfillment === 'pickup' ? t('cart.pickup') : t('cart.cod')}
                  {ord.village ? ` • ${ord.village}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {canCancel && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setActionError('');
                      setBusyId(ord.id);
                      try {
                        await cancelMyOrder(ord.id);
                      } catch (e) {
                        setActionError(e instanceof Error ? e.message : 'Could not cancel order.');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="h-3 w-3" />
                    <span>{isTe ? 'రద్దు' : 'Cancel'}</span>
                  </button>
                )}

                {canConfirmReceived && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setActionError('');
                      setBusyId(ord.id);
                      try {
                        await confirmMyOrderDelivered(ord.id);
                      } catch (e) {
                        setActionError(e instanceof Error ? e.message : 'Could not update delivery.');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1B4332] px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-900 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>{isTe ? 'అందింది' : 'Mark Received'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    ord.items.forEach((it) => {
                      const prod = activeProducts.find((p) => p.id === it.productId);
                      const pk = prod?.packs.find((p) => p.sizeLabel === it.sizeLabel);
                      if (prod && pk) {
                        addItem(prod, pk, it.quantity);
                      }
                    });
                    onAfterReorder?.();
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#1B4332] hover:bg-emerald-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{isTe ? 'మళ్ళీ ఆర్డర్' : 'Reorder'}</span>
                </button>

                {safeWa && (
                  <a
                    href={safeWa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#15803D]"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>

            {/* Verified Delivery Review Input or Display */}
            {ord.customerRating ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 space-y-1">
                <div className="inline-flex items-center gap-1 font-extrabold text-amber-900">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span>
                    {isTe ? 'మీ రేటింగ్' : 'Your Review'}: {ord.customerRating}/5
                  </span>
                </div>
                {ord.customerReview && <p className="text-[11px] text-slate-700">“{ord.customerReview}”</p>}
              </div>
            ) : (
              canReview && (
                <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1B4332]">
                      {isTe ? 'డెలివరీ అనుభవం ఎలా ఉంది?' : 'Rate Your Delivered Order'}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingDrafts((prev) => ({ ...prev, [ord.id]: star }))}
                          aria-label={`Rate ${star} stars`}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              star <= draftRating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      id={`review-input-${ord.id}`}
                      name={`review_${ord.id}`}
                      aria-label={isTe ? 'మీ సమీక్ష రాయండి' : 'Write a short review'}
                      type="text"
                      maxLength={350}
                      value={draftText}
                      onChange={(e) =>
                        setReviewDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder={
                        isTe ? 'మందుల నాణ్యత & డెలివరీ గురించి రాయండి...' : 'Share feedback on delivery & pack...'
                      }
                      className="flex-1 min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      disabled={isBusy || !draftText.trim()}
                      onClick={async () => {
                        setActionError('');
                        setBusyId(ord.id);
                        try {
                          await submitOrderReview(ord.id, draftRating, draftText);
                        } catch (e) {
                          setActionError(
                            e instanceof Error ? e.message : 'Could not save review.'
                          );
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="rounded-lg bg-[#16A34A] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#15803D] disabled:opacity-50 cursor-pointer"
                    >
                      {isTe ? 'పంపండి' : 'Post'}
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
