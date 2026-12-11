/**
 * Familee - the enums (SQLite/MySQL copy).
 *
 * Postgres declares these as native enum types (see schema-pg/enums.ts, the order
 * of values kept identical); SQLite stores them as text with the same value list,
 * MySQL as native enum columns.
 */

import { text } from "drizzle-orm/sqlite-core";

export const APPROLE_VALUES = ["admin", "editor", "viewer"] as const;
export const appRoleEnum = (name: string) => text(name, { enum: APPROLE_VALUES });
export type AppRole = (typeof APPROLE_VALUES)[number];

export const MEMBERROLE_VALUES = ["owner", "admin", "editor", "viewer"] as const;
export const memberRoleEnum = (name: string) => text(name, { enum: MEMBERROLE_VALUES });
export type MemberRole = (typeof MEMBERROLE_VALUES)[number];

export const PRIVACYLEVEL_VALUES = ["public", "members", "private"] as const;
export const privacyLevelEnum = (name: string) => text(name, { enum: PRIVACYLEVEL_VALUES });
export type PrivacyLevel = (typeof PRIVACYLEVEL_VALUES)[number];

export const SEX_VALUES = ["male", "female", "unknown"] as const;
export const sexEnum = (name: string) => text(name, { enum: SEX_VALUES });
export type Sex = (typeof SEX_VALUES)[number];

export const NAMETYPE_VALUES = [
    "birth",
    "married",
    "maiden",
    "also_known_as",
    "nickname",
    "religious",
    "immigrant",
    "legal",
    "transliteration",
    "other",
] as const;
export const nameTypeEnum = (name: string) => text(name, { enum: NAMETYPE_VALUES });
export type NameType = (typeof NAMETYPE_VALUES)[number];

export const FAMILYTYPE_VALUES = [
    "marriage",
    "partnership",
    "civil_union",
    "single_parent",
    "unknown",
] as const;
export const familyTypeEnum = (name: string) => text(name, { enum: FAMILYTYPE_VALUES });
export type FamilyType = (typeof FAMILYTYPE_VALUES)[number];

export const FAMILYSTATUS_VALUES = [
    "active",
    "divorced",
    "annulled",
    "widowed",
    "separated",
    "unknown",
] as const;
export const familyStatusEnum = (name: string) => text(name, { enum: FAMILYSTATUS_VALUES });
export type FamilyStatus = (typeof FAMILYSTATUS_VALUES)[number];

export const PARTNERROLE_VALUES = ["husband", "wife", "partner", "unknown"] as const;
export const partnerRoleEnum = (name: string) => text(name, { enum: PARTNERROLE_VALUES });
export type PartnerRole = (typeof PARTNERROLE_VALUES)[number];

export const CHILDRELATION_VALUES = [
    "biological",
    "adopted",
    "step",
    "foster",
    "guardianship",
    "sealing",
    "unknown",
] as const;
export const childRelationEnum = (name: string) => text(name, { enum: CHILDRELATION_VALUES });
export type ChildRelation = (typeof CHILDRELATION_VALUES)[number];

export const DATEQUALIFIER_VALUES = [
    "exact",
    "about",
    "before",
    "after",
    "between",
    "from_to",
    "estimated",
    "calculated",
    "unknown",
] as const;
export const dateQualifierEnum = (name: string) => text(name, { enum: DATEQUALIFIER_VALUES });
export type DateQualifier = (typeof DATEQUALIFIER_VALUES)[number];

export const DATEPRECISION_VALUES = ["day", "month", "year", "decade", "century"] as const;
export const datePrecisionEnum = (name: string) => text(name, { enum: DATEPRECISION_VALUES });
export type DatePrecision = (typeof DATEPRECISION_VALUES)[number];

export const CALENDAR_VALUES = [
    "gregorian",
    "julian",
    "hebrew",
    "french_republican",
    "unknown",
] as const;
export const calendarEnum = (name: string) => text(name, { enum: CALENDAR_VALUES });
export type Calendar = (typeof CALENDAR_VALUES)[number];

export const EVENTSCOPE_VALUES = ["person", "family", "both"] as const;
export const eventScopeEnum = (name: string) => text(name, { enum: EVENTSCOPE_VALUES });
export type EventScope = (typeof EVENTSCOPE_VALUES)[number];

export const PLACEKIND_VALUES = [
    "country",
    "region",
    "oblast",
    "krai",
    "republic",
    "district",
    "city",
    "town",
    "village",
    "settlement",
    "street",
    "building",
    "cemetery",
    "church",
    "hospital",
    "other",
] as const;
export const placeKindEnum = (name: string) => text(name, { enum: PLACEKIND_VALUES });
export type PlaceKind = (typeof PLACEKIND_VALUES)[number];

export const MEDIAKIND_VALUES = ["photo", "document", "audio", "video", "other"] as const;
export const mediaKindEnum = (name: string) => text(name, { enum: MEDIAKIND_VALUES });
export type MediaKind = (typeof MEDIAKIND_VALUES)[number];

export const MEDIAVARIANT_VALUES = ["thumb", "small", "medium", "large", "original"] as const;
export const mediaVariantEnum = (name: string) => text(name, { enum: MEDIAVARIANT_VALUES });
export type MediaVariant = (typeof MEDIAVARIANT_VALUES)[number];

export const MEDIAROLE_VALUES = [
    "portrait",
    "gallery",
    "document",
    "headstone",
    "signature",
    "other",
] as const;
export const mediaRoleEnum = (name: string) => text(name, { enum: MEDIAROLE_VALUES });
export type MediaRole = (typeof MEDIAROLE_VALUES)[number];

export const AUDITACTION_VALUES = [
    "create",
    "update",
    "delete",
    "restore",
    "merge",
    "import",
    "export",
] as const;
export const auditActionEnum = (name: string) => text(name, { enum: AUDITACTION_VALUES });
export type AuditAction = (typeof AUDITACTION_VALUES)[number];

/** Every enum value in one object: for selects and for validation. */
export const enumValues = {
    appRole: APPROLE_VALUES,
    memberRole: MEMBERROLE_VALUES,
    privacyLevel: PRIVACYLEVEL_VALUES,
    sex: SEX_VALUES,
    nameType: NAMETYPE_VALUES,
    familyType: FAMILYTYPE_VALUES,
    familyStatus: FAMILYSTATUS_VALUES,
    partnerRole: PARTNERROLE_VALUES,
    childRelation: CHILDRELATION_VALUES,
    dateQualifier: DATEQUALIFIER_VALUES,
    datePrecision: DATEPRECISION_VALUES,
    calendar: CALENDAR_VALUES,
    eventScope: EVENTSCOPE_VALUES,
    placeKind: PLACEKIND_VALUES,
    mediaKind: MEDIAKIND_VALUES,
    mediaVariant: MEDIAVARIANT_VALUES,
    mediaRole: MEDIAROLE_VALUES,
    auditAction: AUDITACTION_VALUES,
} as const;
