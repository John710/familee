"use client";

/**
 * Familee - a modal window, as in FinApp and HomeHub.
 *
 * The panel is drawn by the app (so it follows the theme); a click on the backdrop or Escape
 * closes it, the keyboard stays inside while it is open, and the page behind it is locked.
 */

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";

import { useEscapeLayer, useFocusTrap } from "@/lib/focus-trap";

export function Modal({
    open = true,
    title,
    size = "md",
    onClose,
    children,
}: {
    /** A window that draws itself only when it is open may pass this; a caller that mounts it
     * conditionally can leave it out. */
    open?: boolean;
    title: string;
    size?: "md" | "lg";
    onClose: () => void;
    children: ReactNode;
}) {
    const t = useTranslations();
    const boxRef = useRef<HTMLDivElement>(null);

    useEscapeLayer(open, onClose);
    useFocusTrap(boxRef, open);

    useEffect(() => {
        if (!open) return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previous;
        };
    }, [open]);

    if (!open) return null;

    return (
        // biome-ignore lint/a11y/noStaticElementInteractions: the backdrop closes the window
        <div
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                ref={boxRef}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`rounded-box border-base-300 bg-base-100 my-auto flex w-full flex-col gap-4 border p-5 shadow-lg ${
                    size === "lg" ? "max-w-lg" : "max-w-md"
                }`}
            >
                <div className="flex items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold">{title}</h2>
                    <button
                        type="button"
                        className="btn btn-circle btn-ghost btn-sm"
                        onClick={onClose}
                        aria-label={t("common.close")}
                    >
                        <X className="size-4" />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}
