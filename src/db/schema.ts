import { dialect } from "./dialect";
import * as mysqlSchema from "./schema-mysql/index";
import * as pgSchema from "./schema-pg/index";
import * as sqliteSchema from "./schema-sqlite/index";

/**
 * The active dialect's tables, typed as the sqlite copy: the three schemas are
 * shape-identical conversions, so application code imports the tables from
 * here once and never branches on the dialect (the suite pattern).
 */
export const schema = (dialect === "pg"
    ? pgSchema
    : dialect === "mysql"
      ? mysqlSchema
      : sqliteSchema) as unknown as typeof sqliteSchema;

/**
 * The same tables without the sqlite typing cast: the drizzle adapter of
 * better-auth needs the schema in the driver's own dialect shape.
 */
export const dialectSchema =
    dialect === "pg" ? pgSchema : dialect === "mysql" ? mysqlSchema : sqliteSchema;
