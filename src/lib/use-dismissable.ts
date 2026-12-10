"use client";

/**
 * Familee - the shared behaviour of every dropdown (menu, popover, disclosure).
 *
 * Opening and closing, a click elsewhere, Escape, and closing when the page changes. Used by all
 * dropdowns so the handlers are not copied between them. Escape goes through `useEscapeLayer`, so
 * with several layers open (a palette over a menu) one press closes only the topmost one.
 */

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useEscapeLayer } from "@/lib/focus-trap";

export function useDismissable<T extends HTMLElement = HTMLDivElement>(onEscape?: () => void) {
    const [open, setOpen] = useState(false);
    const ref = useRef<T>(null);
    const pathname = usePathname();

    const toggle = useCallback(() => setOpen((value) => !value), []);
    const close = useCallback(() => setOpen(false), []);

    // Going to another page closes the dropdown. The pathname is the trigger, not an input.
    // biome-ignore lint/correctness/useExhaustiveDependencies: a change of page is what closes it
    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    // A click outside the dropdown closes it.
    useEffect(() => {
        if (!open) return;
        const onPointer = (event: MouseEvent) => {
            if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("mousedown", onPointer);
        return () => document.removeEventListener("mousedown", onPointer);
    }, [open]);

    // Escape closes it, but only when no other layer lies over it.
    useEscapeLayer(open, () => {
        setOpen(false);
        onEscape?.();
    });

    return { open, setOpen, toggle, close, ref };
}
