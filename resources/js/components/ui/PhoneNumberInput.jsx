import React from 'react';

/**
 * Extract up to 10 local Philippine mobile digits (e.g. "9171234567") from any input
 * such as "+63 917 123 4567", "639171234567", "09171234567", or "9171234567".
 */
export function normalizePhDigits(value) {
    const str = String(value || '').trim();
    const withoutPrefix = str.startsWith('+63') ? str.slice(3) : str;
    let digits = withoutPrefix.replace(/\D/g, '');
    if (digits.startsWith('63') && digits.length >= 11) {
        digits = digits.slice(2);
    }
    if (digits.startsWith('0')) {
        digits = digits.slice(1);
    }
    return digits.slice(0, 10);
}

/**
 * Format up to 10 local digits as "917 123 4567".
 */
export function formatPhLocalNumber(value) {
    const digits = normalizePhDigits(value);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
}

/**
 * Format as full international PH number "+63 917 123 4567" for saving / display.
 */
export function toFullPhPhoneNumber(value) {
    const formatted = formatPhLocalNumber(value);
    return formatted ? `+63 ${formatted}` : '';
}

/**
 * Check whether the value contains a complete 10-digit Philippine mobile number.
 */
export function isValidPhPhoneNumber(value) {
    return normalizePhDigits(value).length === 10;
}

export default function PhoneNumberInput({
    value = '',
    onChange,
    required = false,
    placeholder = '917 123 4567',
    disabled = false,
}) {
    const localDigits = normalizePhDigits(value);
    const displayValue = formatPhLocalNumber(localDigits);

    const handleChange = (e) => {
        const nextDigits = normalizePhDigits(e.target.value);
        onChange(nextDigits ? `+63 ${formatPhLocalNumber(nextDigits)}` : '');
    };

    return (
        <div className="flex items-stretch w-full bg-white border border-slate-200 rounded-lg overflow-hidden focus-within:border-[#059669] transition-colors">
            <span className="inline-flex items-center px-3 text-xs font-semibold text-slate-600 bg-slate-50 border-r border-slate-200 select-none shrink-0">
                +63
            </span>
            <input
                type="tel"
                inputMode="numeric"
                required={required}
                disabled={disabled}
                maxLength={12}
                value={displayValue}
                onChange={handleChange}
                placeholder={placeholder}
                className="flex-1 min-w-0 px-3 py-2.5 text-xs text-slate-900 bg-white border-0 outline-none placeholder:text-slate-400"
            />
            <span className="inline-flex items-center pr-3 text-[10px] font-medium text-slate-400 tabular-nums select-none shrink-0">
                {localDigits.length}/10
            </span>
        </div>
    );
}

