import { Check, CheckCircle2, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { ORDER_STATUS_FLOW, type OrderStatus } from '../utils/security';

const STATUS_META: Record<
  OrderStatus,
  {
    en: string;
    te: string;
    badgeCls: string;
    Icon: typeof Clock;
  }
> = {
  pending_review: {
    en: 'Pending Review',
    te: 'అడ్మిన్ పరిశీలనలో',
    badgeCls: 'border-amber-300 bg-amber-100 text-amber-950',
    Icon: Clock,
  },
  approved: {
    en: 'Approved',
    te: 'ఆమోదించబడింది',
    badgeCls: 'border-emerald-300 bg-emerald-100 text-emerald-900',
    Icon: CheckCircle2,
  },
  shipped: {
    en: 'Shipped',
    te: 'ప్యాక్ చేసి పంపబడింది',
    badgeCls: 'border-sky-300 bg-sky-100 text-sky-900',
    Icon: PackageCheck,
  },
  out_for_delivery: {
    en: 'On the Way',
    te: 'డెలివరీకి వస్తోంది',
    badgeCls: 'border-indigo-300 bg-indigo-100 text-indigo-900',
    Icon: Truck,
  },
  delivered: {
    en: 'Delivered',
    te: 'డెలివరీ అయింది',
    badgeCls: 'border-emerald-500 bg-[#16A34A] text-white',
    Icon: CheckCircle2,
  },
  cancelled: {
    en: 'Cancelled',
    te: 'రద్దు చేయబడింది',
    badgeCls: 'border-rose-300 bg-rose-100 text-rose-800',
    Icon: XCircle,
  },
};

export function OrderStatusBadge({
  status = 'pending_review',
  isTe = false,
}: {
  status?: OrderStatus;
  isTe?: boolean;
}) {
  const meta = STATUS_META[status] || STATUS_META.pending_review;
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${meta.badgeCls}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{isTe ? meta.te : meta.en}</span>
    </span>
  );
}

export function OrderStatusTimeline({
  status = 'pending_review',
  isTe = false,
}: {
  status?: OrderStatus;
  isTe?: boolean;
}) {
  if (status === 'cancelled') {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
        {isTe ? 'ఈ ఆర్డర్ రద్దు చేయబడింది.' : 'This order has been cancelled.'}
      </div>
    );
  }

  const currentIdx = Math.max(0, ORDER_STATUS_FLOW.indexOf(status));

  return (
    <div className="grid grid-cols-5 gap-1 pt-1">
      {ORDER_STATUS_FLOW.map((stepKey, idx) => {
        const done = idx <= currentIdx;
        const active = idx === currentIdx;
        const meta = STATUS_META[stepKey];
        return (
          <div key={stepKey} className="flex flex-col items-center text-center gap-1">
            <div
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-black transition-all ${
                done
                  ? active
                    ? 'bg-[#EA580C] text-white ring-2 ring-orange-200'
                    : 'bg-[#16A34A] text-white'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              {idx < currentIdx || status === 'delivered' ? (
                <Check className="h-3 w-3" />
              ) : (
                idx + 1
              )}
            </div>
            <span
              className={`text-[9px] leading-tight ${
                done ? 'font-extrabold text-[#14261C]' : 'font-medium text-slate-400'
              }`}
            >
              {isTe ? meta.te.split(' ')[0] : meta.en.replace(' Review', '').replace(' for ', ' ')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
