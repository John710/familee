import { localeBootstrapScript } from "@/i18n/locale-bootstrap";
import { localeCookieName, locales } from "@/i18n/catalogue-config";
/**
 * Familee - the frame of every page under a locale
 *
 * Sets the language and the fonts of the document, the link that skips to the content, the header
 * and the footer with the version, and the colour theme. An unknown locale gets a 404, and the
 * archive asks the search engines to leave it out.
 */

import type { Metadata, Viewport } from "next";
import { Inter, Literata } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { ConfirmProvider } from "@/components/providers/confirm-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { routing } from "@/i18n/routing";

import "../globals.css";

/**
 * Fonts: Inter for the interface, Literata for the headings - serifs suit
 * a family archive. Both are loaded with Cyrillic, otherwise Russian names
 * would be drawn with a fallback font.
 */
const inter = Inter({
    subsets: ["latin", "cyrillic"],
    variable: "--font-inter",
    display: "swap",
});

const literata = Literata({
    subsets: ["latin", "cyrillic"],
    variable: "--font-literata",
    display: "swap",
});

/** Both locales (and any future ones) are built ahead of time. */
export function generateStaticParams() {
    return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
    colorScheme: "light dark",
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#fdfcfb" },
        { media: "(prefers-color-scheme: dark)", color: "#1c1a18" },
    ],
};

type LocaleParams = { locale: string };

export async function generateMetadata({
    params,
}: {
    params: Promise<LocaleParams>;
}): Promise<Metadata> {
    const { locale } = await params;

    if (!hasLocale(routing.locales, locale)) {
        notFound();
    }

    const t = await getTranslations({ locale, namespace: "app" });

    return {
        title: {
            default: t("title"),
            template: `%s — ${t("title")}`,
        },
        description: t("tagline"),
        applicationName: t("name"),
        /** Browsers ask for /favicon.ico by default; the logo tree is served as /icon.svg. */
        icons: { icon: "/icon.svg" },
        /** A family archive has no business in search engines. */
        robots: { index: false, follow: false },
    };
}

export default async function LocaleLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<LocaleParams>;
}) {
    const { locale } = await params;

    if (!hasLocale(routing.locales, locale)) {
        notFound();
    }

    /** Makes it possible to render pages with translations statically. */
    setRequestLocale(locale);

    return (
        <html
            lang={locale}
            className={`${inter.variable} ${literata.variable}`}
            suppressHydrationWarning
        >
            <head>
                <script // biome-ignore lint/security/noDangerouslySetInnerHtml: fixed bootstrap with JSON-escaped build-time configuration
                    dangerouslySetInnerHTML={{
                        __html: localeBootstrapScript({
                            cookieName: localeCookieName,
                            locales,
                            serverLocale: locale,
                        }),
                    }}
                />
            </head>
            <body className="flex min-h-dvh flex-col antialiased">
                <NextIntlClientProvider>
                    <ThemeProvider>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </ThemeProvider>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
