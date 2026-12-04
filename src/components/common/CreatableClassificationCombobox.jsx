import React, { useState, useEffect, useRef } from 'react';
import api from '../../services/api';
import { ChevronDown, Plus, X, Check } from 'lucide-react';

const HIERARCHY_CODE_REGEX = /^[A-Z0-9_-]{2,20}$/;

/**
 * Creatable cascading combobox for Practice Group, Function, and Program.
 * Queries GET /projects/classification-options for existing values and allows inline
 * "+ Add new ..." creation with Code + Name.
 */
export const CreatableClassificationCombobox = ({
  level,
  value = null, // { code, name, isNew? }
  onChange,
  practiceGroupCode = '',
  functionCode = '',
  disabled = false,
  placeholder = 'Type code or name...',
  testId,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [miniOpen, setMiniOpen] = useState(false);
  const [miniCode, setMiniCode] = useState('');
  const [miniName, setMiniName] = useState('');
  const [miniError, setMiniError] = useState('');

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    if (!isOpen || disabled) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ level, limit: '50' });
        if (practiceGroupCode) params.append('practiceGroupCode', practiceGroupCode);
        if (functionCode) params.append('functionCode', functionCode);
        if (query.trim()) params.append('q', query.trim());
        const res = await api.get(`/projects/classification-options?${params.toString()}`);
        if (active) setOptions(res.data || []);
      } catch {
        if (active) setOptions([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, disabled, level, practiceGroupCode, functionCode, query]);

  const trimmedQuery = query.trim();
  const hasExactMatch = trimmedQuery
    ? options.some((opt) => {
        const qLower = trimmedQuery.toLowerCase();
        return (
          opt.code.toLowerCase() === qLower ||
          opt.name.toLowerCase() === qLower ||
          `${opt.code} – ${opt.name}`.toLowerCase() === qLower
        );
      })
    : true;

  const handleSelectOption = (opt) => {
    onChange?.({ code: opt.code, name: opt.name, isNew: false });
    setQuery('');
    setIsOpen(false);
    setMiniOpen(false);
    setMiniError('');
  };

  const handleOpenMiniForm = () => {
    setMiniName(trimmedQuery);
    setMiniCode('');
    setMiniError('');
    setIsOpen(false);
    setMiniOpen(true);
  };

  const handleConfirmMini = () => {
    const cleanCode = miniCode.trim().toUpperCase();
    const cleanName = miniName.trim();
    if (!cleanCode || !cleanName) {
      setMiniError('Both Code and Name are required.');
      return;
    }
    if (!HIERARCHY_CODE_REGEX.test(cleanCode)) {
      setMiniError('Code must be 2-20 characters (A-Z, 0-9, -, _).');
      return;
    }
    onChange?.({ code: cleanCode, name: cleanName, isNew: true });
    setMiniOpen(false);
    setMiniError('');
    setQuery('');
  };

  const handleClear = (e) => {
    e?.stopPropagation();
    onChange?.(null);
    setQuery('');
    setMiniOpen(false);
    setMiniError('');
  };

  if (miniOpen) {
    return (
      <div
        ref={containerRef}
        data-testid={testId}
        className="border border-brand-300 bg-white rounded-md p-2.5 space-y-2 shadow-xs"
      >
        <div className="grid grid-cols-5 gap-1.5">
          <input
            type="text"
            maxLength={20}
            value={miniCode}
            onChange={(e) => setMiniCode(e.target.value.toUpperCase())}
            placeholder="Code"
            aria-label={`${level} new code`}
            className="col-span-2 px-2 py-1 text-xs border border-slate-300 rounded font-mono uppercase focus:border-brand-500 outline-none"
          />
          <input
            type="text"
            value={miniName}
            onChange={(e) => setMiniName(e.target.value)}
            placeholder="Name"
            aria-label={`${level} new name`}
            className="col-span-3 px-2 py-1 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
          />
        </div>
        {miniError && <p className="text-[10px] text-rose-600">{miniError}</p>}
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMiniOpen(false);
              setMiniError('');
            }}
            className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded border border-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmMini}
            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded inline-flex items-center gap-1"
          >
            <Check className="w-3 h-3" />
            Add
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} data-testid={testId} className="relative">
      {value?.code ? (
        <div
          className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded border text-xs bg-white ${
            disabled ? 'bg-slate-100 border-slate-200 text-slate-400' : 'border-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 shrink-0">
              {value.code}
            </span>
            <span className="text-slate-800 font-medium truncate" title={value.name}>
              {value.name}
            </span>
            {value.isNew && (
              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                New
              </span>
            )}
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={`Clear ${level}`}
              className="p-0.5 text-slate-400 hover:text-slate-700 rounded shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            value={query}
            onFocus={() => !disabled && setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            placeholder={placeholder}
            className={`w-full pl-2.5 pr-7 py-2 text-xs border rounded outline-none transition-colors ${
              disabled
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-white border-slate-300 focus:border-brand-500 text-slate-800'
            }`}
          />
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      )}

      {isOpen && !disabled && !value?.code && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg z-50 max-h-56 overflow-y-auto text-xs py-1">
          {loading ? (
            <div className="px-3 py-2 text-slate-400 text-[11px]">Loading options…</div>
          ) : options.length === 0 && !trimmedQuery ? (
            <div className="px-3 py-2 text-slate-400 text-[11px]">
              No existing options. Type a name to add new.
            </div>
          ) : (
            options.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => handleSelectOption(opt)}
                className="w-full text-left px-3 py-1.5 hover:bg-brand-50 flex items-center justify-between gap-2 text-slate-700"
              >
                <span className="truncate">
                  <span className="font-mono font-bold text-slate-800">{opt.code}</span> – {opt.name}
                </span>
                <span className="text-[10px] text-slate-400 shrink-0">{opt.count}</span>
              </button>
            ))
          )}

          {trimmedQuery && !hasExactMatch && (
            <button
              type="button"
              onClick={handleOpenMiniForm}
              className="w-full text-left px-3 py-2 border-t border-slate-100 text-brand-700 hover:bg-brand-50 font-semibold flex items-center gap-1.5"
            >
              <span className="truncate">+ Add new &quot;{trimmedQuery}&quot;</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
