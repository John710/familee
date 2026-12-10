"use client";

/**
 * Familee - a confirmation in the style of the archive, instead of the browser's own box.
 *
 * `useConfirm()` returns `confirm({...}) => Promise<boolean>` that draws a daisyUI window and
 * resolves to true or false. This replaces the hand-kept `ConfirmDialog` state: the caller awaits
 * the answer instead of holding `open`, `title`, `message` and the callbacks itself.
 */

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { useEscapeLayer, useFocusTrap } from "@/lib/focus-trap";
import { cn } from "@/lib/utils";

export interface ConfirmOptions {
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    /** A destructive action gets a red confirm button. */
    danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
    const ctx = useContext(ConfirmContext);
    if (!ctx) throw new Error("useConfirm must be called inside ConfirmProvider");
    return ctx;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
    const t = useTranslations();
    const [state, setState] = useState<ConfirmOptions | null>(null);
    const resolver = useRef<((value: boolean) => void) | null>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);

    const confirm = useCallback<ConfirmFn>((options) => {
        setState(options);
        return new Promise<boolean>((resolve) => {
            resolver.current = resolve;
        });
    }, []);

    function close(result: boolean) {
        setState(null);
        resolver.current?.(result);
        resolver.current = null;
    }

    const open = state !== null;
    useFocusTrap(boxRef, open);
    // Escape cancels only when no other layer lies over this dialog.
    useEscapeLayer(open, () => close(false));

    // The focus goes to the cancel button once, when the dialog opens.
    useEffect(() => {
        if (open) cancelRef.current?.focus();
    }, [open]);

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {state && (
                <div className="modal modal-open" role="alertdialog" aria-modal="true">
                    <div ref={boxRef} className="modal-box max-w-md">
                        <div className="flex items-start gap-3">
                            {state.danger && (
                                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-error/15 text-error">
                                    <AlertTriangle className="size-5" />
                                </span>
                            )}
                            <div className="flex flex-col gap-2">
                                {state.title && (
                                    <h2 className="font-semibold text-lg">{state.title}</h2>
                                )}
                                <p className="text-base-content/70 text-sm">{state.message}</p>
                            </div>
                        </div>
                        <div className="modal-action">
                            <button
                                ref={cancelRef}
                                type="button"
                                className="btn btn-ghost"
                                onClick={() => close(false)}
                            >
                                {state.cancelLabel ?? t("common.cancel")}
                            </button>
                            <button
                                type="button"
                                className={cn("btn", state.danger ? "btn-error" : "btn-primary")}
                                onClick={() => close(true)}
                            >
                                {state.confirmLabel ?? t("common.confirm")}
                            </button>
                        </div>
                    </div>
                    <button
                        type="button"
                        tabIndex={-1}
                        aria-label={t("common.cancel")}
                        className="modal-backdrop bg-black/50"
                        onClick={() => close(false)}
                    />
                </div>
            )}
        </ConfirmContext.Provider>
    );
}
