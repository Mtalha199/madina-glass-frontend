"use client";

import React, { useEffect, useRef } from "react";
import flatpickr from "flatpickr";
import "flatpickr/dist/flatpickr.css";
import { CalenderIcon } from "@/icons";

/**
 * A day chosen from a calendar, not typed. Shows "Wed, 23 Dec 2026" (or
 * `format`); the value stays YYYY-MM-DD. Days before `min` or after `max`
 * cannot be picked.
 */
export default function DayPicker({
  value,
  min,
  max,
  onChange,
  label = "Day",
  format = "D, j M Y",
  className = "w-48",
}: {
  value: string;
  min?: string;
  max?: string;
  onChange: (day: string) => void;
  label?: string;
  format?: string;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const picker = useRef<flatpickr.Instance | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!inputRef.current) return;
    const instance = flatpickr(inputRef.current, {
      dateFormat: "Y-m-d",
      altInput: true,
      altFormat: format,
      altInputClass:
        "h-11 w-full cursor-pointer rounded-lg border border-gray-300 bg-white pl-4 pr-10 text-sm font-medium text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800",
      defaultDate: value,
      minDate: min,
      maxDate: max,
      disableMobile: true,
      monthSelectorType: "static",
      onChange: (_dates, day) => {
        if (day) onChangeRef.current(day);
      },
    });
    instance.altInput?.setAttribute("aria-label", label);
    picker.current = instance;
    return () => {
      instance.destroy();
      picker.current = null;
    };
    // The calendar is made once; value and max are kept in step below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    picker.current?.set("minDate", min || "");
  }, [min]);

  useEffect(() => {
    picker.current?.set("maxDate", max || "");
  }, [max]);

  useEffect(() => {
    const instance = picker.current;
    if (instance && instance.input.value !== value) instance.setDate(value, false);
  }, [value]);

  return (
    <div className={`relative ${className}`}>
      <input ref={inputRef} type="text" defaultValue={value} className="hidden" tabIndex={-1} aria-hidden="true" />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400"
        onClick={() => picker.current?.open()}
      >
        <CalenderIcon className="size-5" />
      </button>
    </div>
  );
}
