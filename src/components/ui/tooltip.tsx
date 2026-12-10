"use client";

/**
 * Familee - a hint in the style of the archive (a HUD), instead of the browser's own box.
 *
 * Unlike the native `title` it appears at once, does not flicker when its text changes, and is
 * rendered into a portal, so a container that clips its content does not cut it off.
 */

import { type ReactNode, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function Tooltip({
    label,
    children,
    className,
}: {
    label: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    const ref = useRef<HTMLSpanElement>(null);
    const [pos, setPos] = useState<{ x: number; y: number; place: "top" | "bottom" } | null>(null);

    function show() {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const place = rect.top > 48 ? "top" : "bottom";
        setPos({
            x: rect.left + rect.width / 2,
            y: place === "top" ? rect.top - 6 : rect.bottom + 6,
            place,
        });
    }

    function hide() {
        setPos(null);
    }

    return (
        // biome-ignore lint/a11y/noStaticElementInteractions: the wrapper only shows a hint
        <span
            ref={ref}
            className={className}
            onMouseEnter={show}
            onMouseLeave={hide}
            onFocus={show}
            onBlur={hide}
        >
            {children}
            {pos &&
                createPortal(
                    <span
                        role="tooltip"
                        style={{ left: pos.x, top: pos.y }}
                        className={`rounded-box border-base-300 bg-base-100 pointer-events-none fixed z-[60] -translate-x-1/2 border px-2 py-1 text-xs whitespace-nowrap shadow-lg ${
                            pos.place === "top" ? "-translate-y-full" : ""
                        }`}
                    >
                        {label}
                    </span>,
                    document.body,
                )}
        </span>
    );
}
