/**
 * Familee - the browser side of the library (places, sources, citations, notes)
 *
 * Runs in the browser and calls the granular route handlers under src/app/api/trees/<slug>
 * (places, sources, persons/<id>/citations, persons|families events citations, notes).
 */

import { apiSend } from "@/lib/api/client";
import type { LibraryResult, PlaceInput, SourceInput } from "@/lib/services/library";

export type { LibraryResult, PlaceInput, SourceInput };

export function savePlaceAction(input: PlaceInput): Promise<LibraryResult> {
    const { slug, ...body } = input;
    return apiSend<LibraryResult>(`/api/trees/${slug}/places`, "POST", body);
}

export function deletePlaceAction(input: { slug: string; id: string }): Promise<LibraryResult> {
    return apiSend<LibraryResult>(`/api/trees/${input.slug}/places/${input.id}`, "DELETE");
}

export function saveSourceAction(input: SourceInput): Promise<LibraryResult> {
    const { slug, ...body } = input;
    return apiSend<LibraryResult>(`/api/trees/${slug}/sources`, "POST", body);
}

export function deleteSourceAction(input: { slug: string; id: string }): Promise<LibraryResult> {
    return apiSend<LibraryResult>(`/api/trees/${input.slug}/sources/${input.id}`, "DELETE");
}

export function saveCitationAction(input: {
    slug: string;
    personId: string;
    sourceId: string;
    page: string;
    textExcerpt: string;
}): Promise<LibraryResult> {
    return apiSend<LibraryResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/citations`,
        "POST",
        { sourceId: input.sourceId, page: input.page, textExcerpt: input.textExcerpt },
    );
}

export function deleteCitationAction(input: {
    slug: string;
    personId: string;
    citationId: string;
}): Promise<LibraryResult> {
    return apiSend<LibraryResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/citations/${input.citationId}`,
        "DELETE",
    );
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
    const owner = input.familyId ? `families/${input.familyId}` : `persons/${input.personId}`;
    return apiSend<LibraryResult>(
        `/api/trees/${input.slug}/${owner}/events/${input.eventId}/citations`,
        "POST",
        { sourceId: input.sourceId, page: input.page, textExcerpt: input.textExcerpt },
    );
}

export function deleteEventCitationAction(input: {
    slug: string;
    personId?: string;
    familyId?: string;
    eventId: string;
    citationId: string;
}): Promise<LibraryResult> {
    const owner = input.familyId ? `families/${input.familyId}` : `persons/${input.personId}`;
    return apiSend<LibraryResult>(
        `/api/trees/${input.slug}/${owner}/events/${input.eventId}/citations/${input.citationId}`,
        "DELETE",
    );
}

export function saveNoteAction(input: {
    slug: string;
    personId: string;
    id: string | null;
    title: string;
    body: string;
}): Promise<LibraryResult> {
    return apiSend<LibraryResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/notes`,
        "POST",
        { id: input.id, title: input.title, body: input.body },
    );
}

export function deleteNoteAction(input: {
    slug: string;
    personId: string;
    id: string;
}): Promise<LibraryResult> {
    return apiSend<LibraryResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/notes/${input.id}`,
        "DELETE",
    );
}
