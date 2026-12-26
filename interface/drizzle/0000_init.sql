CREATE TABLE "app_meta" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visitor_id" text NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"owner_id" text,
	"kind" text NOT NULL,
	"rank" integer DEFAULT 4 NOT NULL,
	"color" text NOT NULL,
	"title" jsonb NOT NULL,
	"cite" jsonb NOT NULL,
	"reference" jsonb,
	"as_of" text,
	"sources" jsonb,
	"notes" jsonb,
	"languages" text[] DEFAULT '{}'::text[] NOT NULL,
	"filename" text,
	"mime_type" text,
	"size_bytes" integer,
	"page_count" integer,
	"status" text DEFAULT 'ready' NOT NULL,
	"error" text,
	"pending_pages" jsonb,
	"is_synthetic" boolean DEFAULT false NOT NULL,
	"article_count" integer DEFAULT 0 NOT NULL,
	"passage_count" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"language" text,
	"abstained" boolean DEFAULT false NOT NULL,
	"engine" text,
	"citations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"related" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"caveat" text,
	"feedback" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "passages" (
	"id" serial PRIMARY KEY NOT NULL,
	"document_id" uuid NOT NULL,
	"lang" text NOT NULL,
	"ordinal" integer NOT NULL,
	"article_key" text NOT NULL,
	"article_number" text,
	"label" text NOT NULL,
	"heading" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content" text NOT NULL,
	"page" integer,
	"status" text,
	"stale_since" text,
	"amended_by" text[],
	"terms" text NOT NULL,
	"head_terms" text DEFAULT '' NOT NULL,
	"gloss_terms" text DEFAULT '' NOT NULL,
	"token_count" integer DEFAULT 0 NOT NULL,
	"tsv" "tsvector" GENERATED ALWAYS AS (array_to_tsvector(string_to_array(btrim(terms || ' ' || btrim(head_terms || ' ' || gloss_terms)), ' '))) STORED
);
--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_visitor_idx" ON "conversations" USING btree ("visitor_id","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_slug_idx" ON "documents" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "documents_owner_idx" ON "documents" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "passages_tsv_idx" ON "passages" USING gin ("tsv");--> statement-breakpoint
CREATE INDEX "passages_order_idx" ON "passages" USING btree ("document_id","lang","ordinal");--> statement-breakpoint
CREATE INDEX "passages_article_idx" ON "passages" USING btree ("document_id","article_key");