import { useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';

export interface SmartDropdownOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  dotHex?: string;
  icon?: ReactNode;
}

interface SmartDropdownProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SmartDropdownOption[];
  modalTitle?: string;
  placeholder?: string;
  searchable?: boolean;
  triggerClassName?: string;
  zIndexClass?: string;
}

/**
 * Branded mobile bottom-sheet / desktop modal dropdown selector.
 * Replaces native <select> elements so menus never overflow narrow frames and look consistent across devices.
 */
export function SmartDropdown({
  id,
  value,
  onChange,
  options,
  modalTitle = 'Choose an Option',
  placeholder = 'Select...',
  searchable,
  triggerClassName = '',
  zIndexClass = 'z-[1150]',
}: SmartDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  useLockBodyScroll(open);

  const selected = options.find((o) => o.value === value);
  const showSearch = searchable ?? options.length >= 7;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const filtered = search.trim()
    ? options.filter((o) => {
        const q = search.trim().toLowerCase();
        return (
          o.label.toLowerCase().includes(q) ||
          (o.subtitle && o.subtitle.toLowerCase().includes(q)) ||
          (o.badge && o.badge.toLowerCase().includes(q))
        );
      })
    : options;

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => {
          setSearch('');
          setOpen(true);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm font-semibold text-slate-900 shadow-2xs transition hover:border-emerald-600 focus:border-emerald-600 focus:outline-none active:scale-[0.99] ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selected?.dotHex && (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
              style={{ backgroundColor: selected.dotHex }}
            />
          )}
          {selected?.icon && <span className="shrink-0">{selected.icon}</span>}
          <span className="truncate">{selected?.label || placeholder}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
            open ? 'rotate-180 text-emerald-700' : ''
          }`}
        />
      </button>

      {open && (
        <div
          data-lenis-prevent
          className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4 overscroll-contain`}
          onClick={() => setOpen(false)}
        >
          <div
            role="listbox"
            data-lenis-prevent
            className="animate-sheet-up w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-emerald-900/10 bg-white shadow-2xl overflow-hidden overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2.5 pb-0.5 flex justify-center sm:hidden">
              <div className="h-1 w-10 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h4 className="text-sm font-bold text-slate-900 truncate">{modalTitle}</h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close selector"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {showSearch && (
              <div className="px-4 pt-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id={`${id}-filter`}
                    name="dropdownFilter"
                    aria-label="Type to filter"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Type to filter..."
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-[#F9FBF9] pl-9 pr-8 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              data-lenis-prevent
              className="max-h-[54vh] overflow-y-auto overscroll-contain p-4 space-y-2 safe-pb"
            >
              {filtered.length === 0 ? (
                <div className="py-6 text-center text-xs font-medium text-slate-500">
                  No matching options found.
                </div>
              ) : (
                filtered.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                        active
                          ? 'border-emerald-700 bg-emerald-50/90'
                          : 'border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {opt.icon && (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-900/10 bg-[#F2F7F2]">
                            {opt.icon}
                          </span>
                        )}
                        {!opt.icon && opt.dotHex && (
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: opt.dotHex }}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-slate-900 leading-snug">
                            {opt.label}
                          </div>
                          {opt.subtitle && (
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {opt.subtitle}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {opt.badge && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {opt.badge}
                          </span>
                        )}
                        {active && (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-white">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
