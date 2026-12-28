CREATE TYPE "public"."email_code_purpose" AS ENUM('SIGN_UP', 'RECOVERY');--> statement-breakpoint
CREATE TYPE "public"."meal_slot" AS ENUM('LUNCH', 'DINNER');--> statement-breakpoint
CREATE TYPE "public"."passkey_challenge_purpose" AS ENUM('SIGN_UP', 'RECOVERY', 'AUTHENTICATION');--> statement-breakpoint
CREATE TYPE "public"."shopping_status" AS ENUM('PENDING', 'CHECKED', 'REMOVED');--> statement-breakpoint
CREATE TYPE "public"."unit_dimension" AS ENUM('MASS', 'VOLUME', 'COUNT');--> statement-breakpoint
CREATE TYPE "public"."unit_system" AS ENUM('METRIC', 'US');--> statement-breakpoint
CREATE TYPE "public"."season_match" AS ENUM('IN_SEASON', 'NOT_OUT_OF_SEASON');--> statement-breakpoint
CREATE TABLE "aisle_kind" (
	"code" text NOT NULL,
	"label" text NOT NULL,
	"rank" integer NOT NULL,
	"default_storage_location_code" text,
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_aisle_kind" PRIMARY KEY("code"),
	CONSTRAINT "uq_aisle_kind_rank" UNIQUE("rank")
);
--> statement-breakpoint
CREATE TABLE "aisle" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind_code" text,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	"default_location_id" uuid,
	CONSTRAINT "pk_aisle" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "allergen" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_allergen" PRIMARY KEY("id"),
	CONSTRAINT "uq_allergen_code" UNIQUE("code"),
	CONSTRAINT "uq_allergen_label" UNIQUE("label")
);
--> statement-breakpoint
CREATE TABLE "climate_zone" (
	"code" text NOT NULL,
	"label" text NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_climate_zone" PRIMARY KEY("code"),
	CONSTRAINT "uq_climate_zone_label" UNIQUE("label")
);
--> statement-breakpoint
CREATE TABLE "cooking_method" (
	"code" text NOT NULL,
	"label" text NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_cooking_method" PRIMARY KEY("code")
);
--> statement-breakpoint
CREATE TABLE "cooking_session" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recipe_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"meal_plan_entry_id" uuid,
	"servings" integer NOT NULL,
	"recipe_version" integer NOT NULL,
	"checked_ingredient_ids" uuid[] DEFAULT '{}' NOT NULL,
	"checked_step_positions" integer[] DEFAULT '{}' NOT NULL,
	"progress_changed_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"abandoned_at" timestamp with time zone,
	CONSTRAINT "pk_cooking_session" PRIMARY KEY("id"),
	CONSTRAINT "ck_cooking_session_servings" CHECK ("cooking_session"."servings" >= 1),
	CONSTRAINT "ck_cooking_session_checked_ingredient_ids" CHECK (array_position("cooking_session"."checked_ingredient_ids", null) is null),
	CONSTRAINT "ck_cooking_session_checked_step_positions" CHECK (coalesce(0 < all("cooking_session"."checked_step_positions"), false))
);
--> statement-breakpoint
CREATE TABLE "dish_type" (
	"code" text NOT NULL,
	"label" text NOT NULL,
	"rank" integer NOT NULL,
	"photo_id" uuid,
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_dish_type" PRIMARY KEY("code"),
	CONSTRAINT "uq_dish_type_rank" UNIQUE("rank")
);
--> statement-breakpoint
CREATE TABLE "email_code" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT (now() + interval '3600000000 microseconds') NOT NULL,
	"email_hash" "bytea" NOT NULL,
	"purpose" "email_code_purpose" NOT NULL,
	"code_hash" "bytea",
	"attempts" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "pk_email_code" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "ingredient_allergen" (
	"ingredient_id" uuid NOT NULL,
	"allergen_id" uuid NOT NULL,
	CONSTRAINT "pk_ingredient_allergen" PRIMARY KEY("ingredient_id","allergen_id")
);
--> statement-breakpoint
CREATE TABLE "ingredient_season" (
	"ingredient_id" uuid NOT NULL,
	"zone_code" text NOT NULL,
	"season_months" integer NOT NULL,
	CONSTRAINT "pk_ingredient_season" PRIMARY KEY("ingredient_id","zone_code"),
	CONSTRAINT "ck_ingredient_season_season_months" CHECK ("ingredient_season"."season_months" between 1 and 4094)
);
--> statement-breakpoint
CREATE TABLE "ingredient" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by_user_id" uuid,
	"name" text NOT NULL,
	"default_aisle_code" text NOT NULL,
	"default_unit_code" text NOT NULL,
	"kcal" numeric(6, 1),
	"protein" numeric(5, 1),
	"carbs" numeric(5, 1),
	"fat" numeric(5, 1),
	"fiber" numeric(5, 1),
	"diet_rank" integer,
	CONSTRAINT "pk_ingredient" PRIMARY KEY("id"),
	CONSTRAINT "uq_ingredient_name" UNIQUE("name"),
	CONSTRAINT "ck_ingredient_diet_rank" CHECK ("ingredient"."diet_rank" between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE "ingredient_unit" (
	"ingredient_id" uuid NOT NULL,
	"unit_code" text NOT NULL,
	"grams_per_unit" numeric(10, 2),
	CONSTRAINT "pk_ingredient_unit" PRIMARY KEY("ingredient_id","unit_code")
);
--> statement-breakpoint
CREATE TABLE "meal_plan_entry" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"slot" "meal_slot" NOT NULL,
	"recipe_id" uuid NOT NULL,
	"servings" integer NOT NULL,
	"placement_changed_at" timestamp with time zone NOT NULL,
	"servings_changed_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "pk_meal_plan_entry" PRIMARY KEY("id"),
	CONSTRAINT "ck_meal_plan_entry_servings" CHECK ("meal_plan_entry"."servings" >= 1)
);
--> statement-breakpoint
CREATE TABLE "passkey_challenge" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT (now() + interval '300000000 microseconds') NOT NULL,
	"challenge_hash" "bytea" NOT NULL,
	"purpose" "passkey_challenge_purpose" NOT NULL,
	"user_id" uuid,
	"email_hash" "bytea",
	CONSTRAINT "pk_passkey_challenge" PRIMARY KEY("id"),
	CONSTRAINT "uq_passkey_challenge_challenge_hash" UNIQUE("challenge_hash")
);
--> statement-breakpoint
CREATE TABLE "passkey" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"credential_id" text NOT NULL,
	"public_key" "bytea" NOT NULL,
	"counter" bigint NOT NULL,
	"transports" text[] NOT NULL,
	"is_backed_up" boolean NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "pk_passkey" PRIMARY KEY("id"),
	CONSTRAINT "uq_passkey_credential_id" UNIQUE("credential_id")
);
--> statement-breakpoint
CREATE TABLE "photo" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_user_id" uuid,
	"large" "bytea" NOT NULL,
	"small" "bytea" NOT NULL,
	CONSTRAINT "pk_photo" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "recipe_cooking_method" (
	"recipe_id" uuid NOT NULL,
	"method_code" text NOT NULL,
	CONSTRAINT "pk_recipe_cooking_method" PRIMARY KEY("recipe_id","method_code")
);
--> statement-breakpoint
CREATE TABLE "recipe_ingredient" (
	"recipe_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"quantity" numeric(10, 2) NOT NULL,
	"unit_code" text NOT NULL,
	CONSTRAINT "pk_recipe_ingredient" PRIMARY KEY("recipe_id","ingredient_id"),
	CONSTRAINT "uq_recipe_ingredient_recipe_id_position" UNIQUE("recipe_id","position"),
	CONSTRAINT "ck_recipe_ingredient_position" CHECK ("recipe_ingredient"."position" > 0),
	CONSTRAINT "ck_recipe_ingredient_quantity" CHECK ("recipe_ingredient"."quantity" > '0')
);
--> statement-breakpoint
CREATE TABLE "recipe_rating" (
	"recipe_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"value" integer,
	"remark" text,
	"changed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_recipe_rating" PRIMARY KEY("recipe_id","user_id"),
	CONSTRAINT "ck_recipe_rating_value" CHECK ("recipe_rating"."value" between 1 and 5),
	CONSTRAINT "ck_recipe_rating_remark" CHECK (("recipe_rating"."remark" is null or "recipe_rating"."value" is not null))
);
--> statement-breakpoint
CREATE TABLE "recipe_step" (
	"recipe_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"instruction" text NOT NULL,
	"duration" interval,
	CONSTRAINT "pk_recipe_step" PRIMARY KEY("recipe_id","position"),
	CONSTRAINT "ck_recipe_step_position" CHECK ("recipe_step"."position" > 0)
);
--> statement-breakpoint
CREATE TABLE "recipe" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"photo_id" uuid,
	"servings" integer DEFAULT 1 NOT NULL,
	"prep_duration" interval DEFAULT interval '0 seconds' NOT NULL,
	"cook_duration" interval DEFAULT interval '0 seconds' NOT NULL,
	"difficulty" integer NOT NULL,
	"dish_type_code" text NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "pk_recipe" PRIMARY KEY("id"),
	CONSTRAINT "ck_recipe_difficulty" CHECK ("recipe"."difficulty" between 1 and 5),
	CONSTRAINT "ck_recipe_servings" CHECK ("recipe"."servings" >= 1)
);
--> statement-breakpoint
CREATE TABLE "saved_recipe" (
	"user_id" uuid NOT NULL,
	"recipe_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_saved_recipe" PRIMARY KEY("user_id","recipe_id")
);
--> statement-breakpoint
CREATE TABLE "shopping_item_source" (
	"shopping_item_id" uuid NOT NULL,
	"meal_plan_entry_id" uuid NOT NULL,
	"status" "shopping_status" NOT NULL,
	"quantity" numeric(10, 2) NOT NULL,
	"unit_code" text NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pk_shopping_item_source" PRIMARY KEY("shopping_item_id","meal_plan_entry_id")
);
--> statement-breakpoint
CREATE TABLE "shopping_item" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"added" boolean DEFAULT false NOT NULL,
	"added_quantity" numeric(10, 2),
	"added_unit_code" text,
	"added_changed_at" timestamp with time zone,
	"added_status" "shopping_status" DEFAULT 'PENDING' NOT NULL,
	"added_status_changed_at" timestamp with time zone,
	CONSTRAINT "pk_shopping_item" PRIMARY KEY("id"),
	CONSTRAINT "uq_shopping_item_user_id_ingredient_id" UNIQUE("user_id","ingredient_id"),
	CONSTRAINT "ck_shopping_item_added_quantity" CHECK (("shopping_item"."added_quantity" is null or "shopping_item"."added_quantity" > '0')),
	CONSTRAINT "ck_shopping_item_added_quantity_added_unit_code" CHECK ((("shopping_item"."added_quantity" is null and "shopping_item"."added_unit_code" is null) or ("shopping_item"."added_quantity" is not null and "shopping_item"."added_unit_code" is not null)))
);
--> statement-breakpoint
CREATE TABLE "shopping_recipe_need" (
	"shopping_item_id" uuid NOT NULL,
	"recipe_id" uuid NOT NULL,
	"status" "shopping_status" NOT NULL,
	"quantity" numeric(10, 2) NOT NULL,
	"unit_code" text NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pk_shopping_recipe_need" PRIMARY KEY("shopping_item_id","recipe_id"),
	CONSTRAINT "ck_shopping_recipe_need_quantity" CHECK ("shopping_recipe_need"."quantity" > '0')
);
--> statement-breakpoint
CREATE TABLE "stock_adjustment" (
	"stock_consumption_id" uuid NOT NULL,
	"stock_item_id" uuid NOT NULL,
	"quantity" numeric(10, 3) NOT NULL,
	"unit_code" text NOT NULL,
	CONSTRAINT "pk_stock_adjustment" PRIMARY KEY("stock_consumption_id","stock_item_id"),
	CONSTRAINT "ck_stock_adjustment_quantity" CHECK ("stock_adjustment"."quantity" <> '0')
);
--> statement-breakpoint
CREATE TABLE "stock_consumption" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"recipe_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "pk_stock_consumption" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "stock_item" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"quantity" numeric(10, 2),
	"unit_code" text,
	"quantity_changed_at" timestamp with time zone NOT NULL,
	"location_code" text NOT NULL,
	"location_changed_at" timestamp with time zone NOT NULL,
	"best_before" date,
	"best_before_changed_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "pk_stock_item" PRIMARY KEY("id"),
	CONSTRAINT "ck_stock_item_quantity" CHECK (("stock_item"."quantity" is null or "stock_item"."quantity" > '0')),
	CONSTRAINT "ck_stock_item_quantity_unit_code" CHECK ((("stock_item"."quantity" is null and "stock_item"."unit_code" is null) or ("stock_item"."quantity" is not null and "stock_item"."unit_code" is not null)))
);
--> statement-breakpoint
CREATE TABLE "storage_location_kind" (
	"code" text NOT NULL,
	"label" text NOT NULL,
	"rank" integer NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_storage_location_kind" PRIMARY KEY("code"),
	CONSTRAINT "uq_storage_location_kind_rank" UNIQUE("rank")
);
--> statement-breakpoint
CREATE TABLE "storage_location" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "pk_storage_location" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "unit" (
	"abbreviation" text NOT NULL,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"dimension" "unit_dimension" NOT NULL,
	"system" "unit_system",
	"to_base" numeric(14, 10),
	"retired_at" timestamp with time zone,
	CONSTRAINT "pk_unit" PRIMARY KEY("code")
);
--> statement-breakpoint
CREATE TABLE "user_allergen" (
	"user_id" uuid NOT NULL,
	"allergen_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_user_allergen" PRIMARY KEY("user_id","allergen_id")
);
--> statement-breakpoint
CREATE TABLE "user_identity" (
	"user_id" uuid NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_user_identity" PRIMARY KEY("user_id"),
	CONSTRAINT "uq_user_identity_email" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "user_ingredient_preference" (
	"user_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"aisle_id" uuid,
	"default_unit_code" text,
	"is_staple" boolean DEFAULT false NOT NULL,
	"staple_changed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_user_ingredient_preference" PRIMARY KEY("user_id","ingredient_id")
);
--> statement-breakpoint
CREATE TABLE "user_recent_search" (
	"user_id" uuid NOT NULL,
	"queries" text[] DEFAULT '{}' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_user_recent_search" PRIMARY KEY("user_id"),
	CONSTRAINT "ck_user_recent_search_queries" CHECK (cardinality("user_recent_search"."queries") <= 10)
);
--> statement-breakpoint
CREATE TABLE "user_session" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT (now() + interval '7776000000000 microseconds') NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token_hash" "bytea" NOT NULL,
	"access_token_expires_at" timestamp with time zone NOT NULL,
	"refresh_token_hash" "bytea" NOT NULL,
	"parent_refresh_token_hash" "bytea",
	"revoked_at" timestamp with time zone,
	CONSTRAINT "pk_user_session" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" uuid NOT NULL,
	"expiry_reminders_enabled" boolean DEFAULT false NOT NULL,
	"reminders_prompted_at" timestamp with time zone,
	"reminder_lead_days" integer DEFAULT 3 NOT NULL,
	"reminder_time" time DEFAULT '17:00:00' NOT NULL,
	"time_zone" text DEFAULT 'Europe/Paris' NOT NULL,
	"shopping_horizon" date,
	"climate_zone_code" text DEFAULT 'FR' NOT NULL,
	"season_match" "season_match",
	"search_preferences_changed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_user_settings" PRIMARY KEY("user_id"),
	CONSTRAINT "ck_user_settings_reminder_lead_days" CHECK ("user_settings"."reminder_lead_days" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_user" PRIMARY KEY("id")
);
--> statement-breakpoint
ALTER TABLE "aisle_kind" ADD CONSTRAINT "fk_aisle_kind_default_storage_location_code" FOREIGN KEY ("default_storage_location_code") REFERENCES "public"."storage_location_kind"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aisle" ADD CONSTRAINT "fk_aisle_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aisle" ADD CONSTRAINT "fk_aisle_kind_code" FOREIGN KEY ("kind_code") REFERENCES "public"."aisle_kind"("code") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aisle" ADD CONSTRAINT "fk_aisle_default_location_id" FOREIGN KEY ("default_location_id") REFERENCES "public"."storage_location"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cooking_session" ADD CONSTRAINT "fk_cooking_session_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cooking_session" ADD CONSTRAINT "fk_cooking_session_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cooking_session" ADD CONSTRAINT "fk_cooking_session_meal_plan_entry_id" FOREIGN KEY ("meal_plan_entry_id") REFERENCES "public"."meal_plan_entry"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dish_type" ADD CONSTRAINT "fk_dish_type_photo_id" FOREIGN KEY ("photo_id") REFERENCES "public"."photo"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_allergen" ADD CONSTRAINT "fk_ingredient_allergen_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_allergen" ADD CONSTRAINT "fk_ingredient_allergen_allergen_id" FOREIGN KEY ("allergen_id") REFERENCES "public"."allergen"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_season" ADD CONSTRAINT "fk_ingredient_season_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_season" ADD CONSTRAINT "fk_ingredient_season_zone_code" FOREIGN KEY ("zone_code") REFERENCES "public"."climate_zone"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient" ADD CONSTRAINT "fk_ingredient_created_by_user_id" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient" ADD CONSTRAINT "fk_ingredient_default_aisle_code" FOREIGN KEY ("default_aisle_code") REFERENCES "public"."aisle_kind"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient" ADD CONSTRAINT "fk_ingredient_default_unit_code" FOREIGN KEY ("default_unit_code") REFERENCES "public"."unit"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_unit" ADD CONSTRAINT "fk_ingredient_unit_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingredient_unit" ADD CONSTRAINT "fk_ingredient_unit_unit_code" FOREIGN KEY ("unit_code") REFERENCES "public"."unit"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_plan_entry" ADD CONSTRAINT "fk_meal_plan_entry_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_plan_entry" ADD CONSTRAINT "fk_meal_plan_entry_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passkey" ADD CONSTRAINT "fk_passkey_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "fk_photo_created_by_user_id" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_cooking_method" ADD CONSTRAINT "fk_recipe_cooking_method_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_cooking_method" ADD CONSTRAINT "fk_recipe_cooking_method_method_code" FOREIGN KEY ("method_code") REFERENCES "public"."cooking_method"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredient" ADD CONSTRAINT "fk_recipe_ingredient_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredient" ADD CONSTRAINT "fk_recipe_ingredient_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredient" ADD CONSTRAINT "fk_recipe_ingredient_unit_code" FOREIGN KEY ("unit_code") REFERENCES "public"."unit"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_rating" ADD CONSTRAINT "fk_recipe_rating_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_rating" ADD CONSTRAINT "fk_recipe_rating_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_step" ADD CONSTRAINT "fk_recipe_step_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe" ADD CONSTRAINT "fk_recipe_created_by_user_id" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe" ADD CONSTRAINT "fk_recipe_dish_type_code" FOREIGN KEY ("dish_type_code") REFERENCES "public"."dish_type"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe" ADD CONSTRAINT "fk_recipe_photo_id" FOREIGN KEY ("photo_id") REFERENCES "public"."photo"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_recipe" ADD CONSTRAINT "fk_saved_recipe_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_recipe" ADD CONSTRAINT "fk_saved_recipe_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_item_source" ADD CONSTRAINT "fk_shopping_item_source_shopping_item_id" FOREIGN KEY ("shopping_item_id") REFERENCES "public"."shopping_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_item_source" ADD CONSTRAINT "fk_shopping_item_source_meal_plan_entry_id" FOREIGN KEY ("meal_plan_entry_id") REFERENCES "public"."meal_plan_entry"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_item_source" ADD CONSTRAINT "fk_shopping_item_source_unit_code" FOREIGN KEY ("unit_code") REFERENCES "public"."unit"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_item" ADD CONSTRAINT "fk_shopping_item_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_item" ADD CONSTRAINT "fk_shopping_item_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_item" ADD CONSTRAINT "fk_shopping_item_added_unit_code" FOREIGN KEY ("added_unit_code") REFERENCES "public"."unit"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_recipe_need" ADD CONSTRAINT "fk_shopping_recipe_need_shopping_item_id" FOREIGN KEY ("shopping_item_id") REFERENCES "public"."shopping_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_recipe_need" ADD CONSTRAINT "fk_shopping_recipe_need_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_recipe_need" ADD CONSTRAINT "fk_shopping_recipe_need_unit_code" FOREIGN KEY ("unit_code") REFERENCES "public"."unit"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_adjustment" ADD CONSTRAINT "fk_stock_adjustment_stock_consumption_id" FOREIGN KEY ("stock_consumption_id") REFERENCES "public"."stock_consumption"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_adjustment" ADD CONSTRAINT "fk_stock_adjustment_stock_item_id" FOREIGN KEY ("stock_item_id") REFERENCES "public"."stock_item"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_adjustment" ADD CONSTRAINT "fk_stock_adjustment_unit_code" FOREIGN KEY ("unit_code") REFERENCES "public"."unit"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_consumption" ADD CONSTRAINT "fk_stock_consumption_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_consumption" ADD CONSTRAINT "fk_stock_consumption_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_item" ADD CONSTRAINT "fk_stock_item_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_item" ADD CONSTRAINT "fk_stock_item_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_item" ADD CONSTRAINT "fk_stock_item_unit_code" FOREIGN KEY ("unit_code") REFERENCES "public"."unit"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_item" ADD CONSTRAINT "fk_stock_item_location_code" FOREIGN KEY ("location_code") REFERENCES "public"."storage_location_kind"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_location" ADD CONSTRAINT "fk_storage_location_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_allergen" ADD CONSTRAINT "fk_user_allergen_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_allergen" ADD CONSTRAINT "fk_user_allergen_allergen_id" FOREIGN KEY ("allergen_id") REFERENCES "public"."allergen"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_identity" ADD CONSTRAINT "fk_user_identity_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_ingredient_preference" ADD CONSTRAINT "fk_user_ingredient_preference_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_ingredient_preference" ADD CONSTRAINT "fk_user_ingredient_preference_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredient"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_ingredient_preference" ADD CONSTRAINT "fk_user_ingredient_preference_aisle_id" FOREIGN KEY ("aisle_id") REFERENCES "public"."aisle"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_ingredient_preference" ADD CONSTRAINT "fk_user_ingredient_preference_default_unit_code" FOREIGN KEY ("default_unit_code") REFERENCES "public"."unit"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_recent_search" ADD CONSTRAINT "fk_user_recent_search_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_session" ADD CONSTRAINT "fk_user_session_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "fk_user_settings_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "fk_user_settings_climate_zone_code" FOREIGN KEY ("climate_zone_code") REFERENCES "public"."climate_zone"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ix_aisle_kind_default_storage_location_code" ON "aisle_kind" USING btree ("default_storage_location_code");--> statement-breakpoint
CREATE INDEX "ix_aisle_user_id" ON "aisle" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_aisle_kind_code" ON "aisle" USING btree ("kind_code");--> statement-breakpoint
CREATE INDEX "ix_aisle_default_location_id" ON "aisle" USING btree ("default_location_id");--> statement-breakpoint
CREATE INDEX "ix_cooking_session_recipe_id" ON "cooking_session" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "ix_cooking_session_meal_plan_entry_id" ON "cooking_session" USING btree ("meal_plan_entry_id");--> statement-breakpoint
CREATE INDEX "ix_cooking_session_user_id_recipe_id" ON "cooking_session" USING btree ("user_id","recipe_id");--> statement-breakpoint
CREATE INDEX "ix_dish_type_photo_id" ON "dish_type" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "ix_email_code_expires_at" ON "email_code" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "ix_email_code_email_hash" ON "email_code" USING btree ("email_hash");--> statement-breakpoint
CREATE INDEX "ix_ingredient_allergen_allergen_id" ON "ingredient_allergen" USING btree ("allergen_id");--> statement-breakpoint
CREATE INDEX "ix_ingredient_season_zone_code" ON "ingredient_season" USING btree ("zone_code");--> statement-breakpoint
CREATE INDEX "ix_ingredient_created_by_user_id" ON "ingredient" USING btree ("created_by_user_id");--> statement-breakpoint
CREATE INDEX "ix_ingredient_default_aisle_code" ON "ingredient" USING btree ("default_aisle_code");--> statement-breakpoint
CREATE INDEX "ix_ingredient_default_unit_code" ON "ingredient" USING btree ("default_unit_code");--> statement-breakpoint
CREATE INDEX "ix_ingredient_name_trgm" ON "ingredient" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "ix_ingredient_unit_unit_code" ON "ingredient_unit" USING btree ("unit_code");--> statement-breakpoint
CREATE INDEX "ix_meal_plan_entry_recipe_id" ON "meal_plan_entry" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "ix_meal_plan_entry_user_id_date" ON "meal_plan_entry" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "ix_passkey_challenge_expires_at" ON "passkey_challenge" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "ix_passkey_user_id" ON "passkey" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_photo_created_by_user_id" ON "photo" USING btree ("created_by_user_id");--> statement-breakpoint
CREATE INDEX "ix_recipe_cooking_method_method_code" ON "recipe_cooking_method" USING btree ("method_code");--> statement-breakpoint
CREATE INDEX "ix_recipe_ingredient_ingredient_id" ON "recipe_ingredient" USING btree ("ingredient_id");--> statement-breakpoint
CREATE INDEX "ix_recipe_ingredient_unit_code" ON "recipe_ingredient" USING btree ("unit_code");--> statement-breakpoint
CREATE INDEX "ix_recipe_rating_user_id_recipe_id" ON "recipe_rating" USING btree ("user_id","recipe_id");--> statement-breakpoint
CREATE INDEX "ix_recipe_created_by_user_id" ON "recipe" USING btree ("created_by_user_id");--> statement-breakpoint
CREATE INDEX "ix_recipe_dish_type_code" ON "recipe" USING btree ("dish_type_code");--> statement-breakpoint
CREATE INDEX "ix_recipe_photo_id" ON "recipe" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "ix_recipe_title_trgm" ON "recipe" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "ix_recipe_description_trgm" ON "recipe" USING gin ("description" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "ix_recipe_fulltext" ON "recipe" USING gin (to_tsvector('french', (coalesce("title", '') || ' '::text || coalesce("description", ''))));--> statement-breakpoint
CREATE INDEX "ix_recipe_difficulty" ON "recipe" USING btree ("difficulty");--> statement-breakpoint
CREATE INDEX "ix_recipe_prep_duration" ON "recipe" USING btree ("prep_duration");--> statement-breakpoint
CREATE INDEX "ix_recipe_cook_duration" ON "recipe" USING btree ("cook_duration");--> statement-breakpoint
CREATE INDEX "ix_recipe_total_duration" ON "recipe" USING btree (("prep_duration" + "cook_duration"));--> statement-breakpoint
CREATE INDEX "ix_saved_recipe_recipe_id_user_id" ON "saved_recipe" USING btree ("recipe_id","user_id");--> statement-breakpoint
CREATE INDEX "ix_shopping_item_source_meal_plan_entry_id" ON "shopping_item_source" USING btree ("meal_plan_entry_id");--> statement-breakpoint
CREATE INDEX "ix_shopping_item_source_unit_code" ON "shopping_item_source" USING btree ("unit_code");--> statement-breakpoint
CREATE INDEX "ix_shopping_item_ingredient_id" ON "shopping_item" USING btree ("ingredient_id");--> statement-breakpoint
CREATE INDEX "ix_shopping_item_added_unit_code" ON "shopping_item" USING btree ("added_unit_code");--> statement-breakpoint
CREATE INDEX "ix_shopping_recipe_need_recipe_id" ON "shopping_recipe_need" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "ix_shopping_recipe_need_unit_code" ON "shopping_recipe_need" USING btree ("unit_code");--> statement-breakpoint
CREATE INDEX "ix_stock_adjustment_stock_item_id" ON "stock_adjustment" USING btree ("stock_item_id");--> statement-breakpoint
CREATE INDEX "ix_stock_adjustment_unit_code" ON "stock_adjustment" USING btree ("unit_code");--> statement-breakpoint
CREATE INDEX "ix_stock_consumption_user_id" ON "stock_consumption" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_stock_consumption_recipe_id" ON "stock_consumption" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "ix_stock_item_ingredient_id" ON "stock_item" USING btree ("ingredient_id");--> statement-breakpoint
CREATE INDEX "ix_stock_item_unit_code" ON "stock_item" USING btree ("unit_code");--> statement-breakpoint
CREATE INDEX "ix_stock_item_location_code" ON "stock_item" USING btree ("location_code");--> statement-breakpoint
CREATE INDEX "ix_stock_item_user_id_ingredient_id" ON "stock_item" USING btree ("user_id","ingredient_id");--> statement-breakpoint
CREATE INDEX "ix_stock_item_best_before" ON "stock_item" USING btree ("best_before");--> statement-breakpoint
CREATE INDEX "ix_storage_location_user_id" ON "storage_location" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_user_allergen_allergen_id_user_id" ON "user_allergen" USING btree ("allergen_id","user_id");--> statement-breakpoint
CREATE INDEX "ix_user_ingredient_preference_ingredient_id_user_id" ON "user_ingredient_preference" USING btree ("ingredient_id","user_id");--> statement-breakpoint
CREATE INDEX "ix_user_ingredient_preference_aisle_id" ON "user_ingredient_preference" USING btree ("aisle_id");--> statement-breakpoint
CREATE INDEX "ix_user_ingredient_preference_default_unit_code" ON "user_ingredient_preference" USING btree ("default_unit_code");--> statement-breakpoint
CREATE INDEX "ix_user_session_expires_at" ON "user_session" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "ix_user_session_user_id" ON "user_session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_user_settings_climate_zone_code" ON "user_settings" USING btree ("climate_zone_code");