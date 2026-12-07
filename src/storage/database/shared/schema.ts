import {
	check,
	foreignKey,
	index,
	integer,
	jsonb,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
	varchar,
} from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const timelineEntries = pgTable("timeline_entries", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	category: varchar({ length: 20 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	contentType: varchar("content_type", { length: 20 }).notNull(),
	content: text(),
	description: text(),
	fileUrl: text("file_url"),
	fileName: varchar("file_name", { length: 255 }),
	linkUrl: text("link_url"),
	entryDate: timestamp("entry_date", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("timeline_entries_category_idx").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("timeline_entries_content_type_idx").using("btree", table.contentType.asc().nullsLast().op("text_ops")),
	index("timeline_entries_entry_date_idx").using("btree", table.entryDate.asc().nullsLast().op("timestamptz_ops")),
	check("timeline_entries_category_check", sql`${table.category} in ('learning', 'portfolio')`),
	check(
		"timeline_entries_content_type_check",
		sql`${table.contentType} in ('text', 'image', 'video', 'document', 'link')`
	),
	check("timeline_entries_title_check", sql`char_length(btrim(${table.title})) > 0`),
]);

export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const credentials = pgTable("credentials", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	type: varchar({ length: 20 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	description: text(),
	fileUrl: text("file_url"),
	fileName: varchar("file_name", { length: 255 }),
	credentialDate: varchar("credential_date", { length: 50 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("credentials_type_idx").using("btree", table.type.asc().nullsLast().op("text_ops")),
	check("credentials_type_check", sql`${table.type} in ('award', 'certificate')`),
	check("credentials_title_check", sql`char_length(btrim(${table.title})) > 0`),
]);

/** 博客文章：前台公开只读，写操作由管理口令保护（见 /api/articles） */
export const articles = pgTable("articles", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	summary: text(),
	content: text(),
	coverUrl: text("cover_url"),
	tags: varchar({ length: 255 }),
	status: varchar({ length: 20 }).notNull().default("published"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("articles_status_published_idx").using("btree", table.status.asc().nullsLast().op("text_ops"), table.publishedAt.desc().nullsLast().op("timestamptz_ops")),
	index("articles_published_at_idx").using("btree", table.publishedAt.desc().nullsLast().op("timestamptz_ops")),
	check("articles_status_check", sql`${table.status} in ('draft', 'published')`),
	check("articles_title_check", sql`char_length(btrim(${table.title})) > 0`),
]);

/** 吐槽墙：一条一句吐槽，前台公开只读，写操作由管理口令保护（见 /api/wall） */
export const wallPosts = pgTable("wall_posts", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	content: text().notNull(),
	author: varchar({ length: 60 }).default("匿名"),
	tag: varchar({ length: 40 }),
	/** 媒体附件：[{ url, type: 'image' | 'video', poster? }] */
	media: jsonb().default([]).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("wall_posts_created_at_idx").using("btree", table.createdAt.desc().nullsLast().op("timestamptz_ops")),
	check("wall_posts_content_check", sql`char_length(btrim(${table.content})) > 0`),
]);

/** 学习科目：每个科目单独一个页面，承载该科目的每日笔记（见 /notes/[id]） */
export const noteSubjects = pgTable("note_subjects", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	name: varchar({ length: 120 }).notNull(),
	summary: text(),
	/** 展示顺序，数字越小越靠前 */
	sortOrder: serial("sort_order").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	check("note_subjects_name_check", sql`char_length(btrim(${table.name})) > 0`),
]);

/** 关于我页面的能力标签：后台可增删改与排序（见 /api/profile-tags，写入走 /contact/manage?tab=tags） */
export const profileTags = pgTable("profile_tags", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	label: varchar({ length: 60 }).notNull(),
	/** 展示顺序，数字越小越靠前 */
	sortOrder: integer("sort_order").notNull().default(0),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("profile_tags_label_ci_uidx").on(sql`lower(btrim(${table.label}))`),
	check("profile_tags_label_check", sql`char_length(btrim(${table.label})) > 0`),
]);

/** 关于我页面的自我介绍：单例表，主键固定 default，后台只能改内容不能新增第二条（见 /api/profile-intro） */
export const profileIntro = pgTable("profile_intro", {
	id: varchar({ length: 16 }).primaryKey().notNull().default("default"),
	content: text().notNull().default(""),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	check("profile_intro_singleton_check", sql`${table.id} = 'default'`),
]);

/**
 * 学习笔记：属于某个科目，可按日期归档、可反复修改重新发布
 */
export const noteEntries = pgTable("note_entries", {
	id: varchar({ length: 36 }).default(sql`gen_random_uuid()`).primaryKey().notNull(),
	subjectId: varchar("subject_id", { length: 36 }).notNull(),
	title: varchar({ length: 200 }).notNull(),
	content: text(),
	/** 配图：[{ url, type: 'image' | 'video', poster? }] */
	media: jsonb().default([]).notNull(),
	noteDate: timestamp("note_date", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("note_entries_subject_idx").using("btree", table.subjectId.asc().nullsLast().op("text_ops"), table.noteDate.desc().nullsLast().op("timestamptz_ops")),
	index("note_entries_note_date_idx").using("btree", table.noteDate.desc().nullsLast().op("timestamptz_ops")),
	foreignKey({
		columns: [table.subjectId],
		foreignColumns: [noteSubjects.id],
		name: "note_entries_subject_id_fkey",
	}).onDelete("cascade"),
	check("note_entries_title_check", sql`char_length(btrim(${table.title})) > 0`),
]);
