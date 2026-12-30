CREATE TYPE "public"."ingredient_kind" AS ENUM('INGREDIENT', 'PREPARED', 'BRANDED');--> statement-breakpoint
ALTER TABLE "ingredient" ADD COLUMN "kind" "ingredient_kind";--> statement-breakpoint
ALTER TABLE "ingredient" ADD COLUMN "source_food_id" text;--> statement-breakpoint
ALTER TABLE "ingredient" ADD CONSTRAINT "uq_ingredient_source_food_id" UNIQUE("source_food_id");