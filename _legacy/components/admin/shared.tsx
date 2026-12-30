'use client';

import React, { useEffect, useState } from 'react';

/** fetch() wrapper: returns parsed JSON or throws an Error with the API's message. */
export async function api<T = any>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init || {};
  const res = await fetch(url, {
    ...rest,
    headers: json !== undefined ? { 'Content-Type': 'application/json', ...(rest.headers || {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok || (data && data.success === false)) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

/** Debounce a fast-changing value (e.g. search input). */
export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function TabHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'stone',
  loading,
  hint,
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ElementType;
  tone?: 'stone' | 'brand' | 'green' | 'red' | 'blue' | 'amber';
  loading?: boolean;
  hint?: string;
  onClick?: () => void;
}) {
  const tones = {
    stone: 'bg-stone-100 text-stone-600',
    brand: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    red: 'bg-rose-50 text-rose-700',
    blue: 'bg-sky-50 text-sky-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  const Comp: any = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`card flex items-start gap-3 p-4 text-left ${onClick ? 'transition hover:border-brand-300 hover:shadow-lift' : ''}`}
    >
      {Icon && (
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-xs font-medium text-stone-500">{label}</span>
        {loading ? (
          <span className="skeleton mt-1.5 block h-7 w-12" />
        ) : (
          <span className="mt-0.5 block text-2xl font-semibold tabular-nums text-stone-900">{value}</span>
        )}
        {hint && <span className="mt-0.5 block text-xs text-stone-400">{hint}</span>}
      </span>
    </Comp>
  );
}

/** Local YYYY-MM-DD for "today" (avoids UTC off-by-one). */
export function todayYMD(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ymd(s?: string | null) {
  return String(s || '').split('T')[0].split(' ')[0];
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-stone-100 p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            value === o.value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs text-stone-400">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
