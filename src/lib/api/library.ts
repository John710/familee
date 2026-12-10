/**
 * Familee - the browser side of the library (places, sources, citations, notes)
 *
 * Runs in the browser and calls the route handler POST /api/trees/<slug>/library, naming the
 * operation with the `action` field.
 */

import { apiSend } from "@/lib/api/client";
import type { LibraryResult, PlaceInput, SourceInput } from "@/lib/services/library";

export type { LibraryResult, PlaceInput, SourceInput };

function library(slug: string, body: Record<string, unknown>): Promise<LibraryResult> {
    return apiSend<LibraryResult>(`/api/trees/${slug}/library`, "POST", body);
}

export function savePlaceAction(input: PlaceInput): Promise<LibraryResult> {
    return library(input.slug, { action: "savePlace", ...input });
}

export function deletePlaceAction(input: { slug: string; id: string }): Promise<LibraryResult> {
    return library(input.slug, { action: "deletePlace", id: input.id });
}

export function saveSourceAction(input: SourceInput): Promise<LibraryResult> {
    return library(input.slug, { action: "saveSource", ...input });
}

export function deleteSourceAction(input: { slug: string; id: string }): Promise<LibraryResult> {
    return library(input.slug, { action: "deleteSource", id: input.id });
}

export function saveCitationAction(input: {
    slug: string;
    personId: string;
    sourceId: string;
    page: string;
    textExcerpt: string;
}): Promise<LibraryResult> {
    return library(input.slug, { action: "saveCitation", ...input });
}

export function deleteCitationAction(input: {
    slug: string;
    personId: string;
    citationId: string;
}): Promise<LibraryResult> {
    return library(input.slug, { action: "deleteCitation", ...input });
}

export function saveEventCitationAction(input: {
    slug: string;
    personId?: string;
    familyId?: string;
    eventId: string;
    sourceId: string;
    page: string;
    textExcerpt: string;
}): Promise<LibraryResult> {
    return library(input.slug, { action: "saveEventCitation", ...input });
}

export function deleteEventCitationAction(input: {
    slug: string;
    personId?: string;
    familyId?: string;
    citationId: string;
}): Promise<LibraryResult> {
    return library(input.slug, { action: "deleteEventCitation", ...input });
}

export function saveNoteAction(input: {
    slug: string;
    personId: string;
    id: string | null;
    title: string;
    body: string;
}): Promise<LibraryResult> {
    return library(input.slug, { action: "saveNote", ...input });
}

export function deleteNoteAction(input: {
    slug: string;
    personId: string;
    id: string;
}): Promise<LibraryResult> {
    return library(input.slug, { action: "deleteNote", ...input });
}
