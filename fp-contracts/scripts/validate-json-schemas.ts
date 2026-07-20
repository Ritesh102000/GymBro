import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import {
  Ajv2020,
  type AnySchema,
  type ValidateFunction,
} from "ajv/dist/2020.js";
import type { FormatsPlugin } from "ajv-formats";
import { glob } from "glob";

type JsonObject = Record<string, unknown>;

const require = createRequire(import.meta.url);
const addFormats = require("ajv-formats") as FormatsPlugin;

function asObject(value: unknown, source: string): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${source} must contain a JSON object`);
  }
  return value as JsonObject;
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, "utf8")) as unknown;
}

function schemaId(schema: JsonObject, file: string): string {
  const value = schema.$id;
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${file} must define a non-empty $id`);
  }
  return value;
}

function exampleSchemaPath(file: string): string {
  const relative = path.relative("examples/json", file);
  return path.join(
    "schemas/json",
    relative.replace(/\.(valid|invalid)\.json$/u, ".json"),
  );
}

async function compileSchemas(): Promise<Map<string, ValidateFunction>> {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);

  const files = (
    await glob("schemas/json/**/*.json", { nodir: true, posix: true })
  ).sort((left, right) => left.localeCompare(right, "en"));
  const schemas = new Map<string, JsonObject>();

  for (const file of files) {
    const schema = asObject(await readJson(file), file);
    schemaId(schema, file);
    schemas.set(file, schema);
    ajv.addSchema(schema as AnySchema);
  }

  const validators = new Map<string, ValidateFunction>();
  for (const [file, schema] of schemas) {
    const id = schemaId(schema, file);
    const validator = ajv.getSchema(id);
    if (!validator) {
      throw new Error(`Ajv did not compile ${file}`);
    }
    validators.set(file, validator);
  }

  console.log(`Compiled ${validators.size} JSON Schema document(s).`);
  return validators;
}

async function validateExamples(
  validators: Map<string, ValidateFunction>,
): Promise<void> {
  const files = (
    await glob("examples/json/**/*.{valid,invalid}.json", {
      nodir: true,
      posix: true,
    })
  ).sort((left, right) => left.localeCompare(right, "en"));

  for (const file of files) {
    const target = exampleSchemaPath(file);
    const validator = validators.get(target);
    if (!validator) {
      throw new Error(`${file} has no matching schema at ${target}`);
    }

    const valid = validator(await readJson(file));
    const expectedValid = file.endsWith(".valid.json");
    if (valid !== expectedValid) {
      throw new Error(
        `${file} expected valid=${expectedValid} but got valid=${valid}: ${JSON.stringify(validator.errors)}`,
      );
    }
  }

  console.log(`Validated ${files.length} JSON example fixture(s).`);
}

async function validateDuplicateFixture(): Promise<void> {
  const file = "examples/event-stream/duplicate-event-ids.invalid.json";
  const value = await readJson(file);
  if (!Array.isArray(value)) {
    throw new Error(`${file} must contain an array`);
  }

  const seen = new Set<string>();
  let duplicateFound = false;
  for (const item of value) {
    const event = asObject(item, file);
    const eventId = event.event_id;
    if (typeof eventId !== "string") {
      throw new Error(`${file} contains an event without event_id`);
    }
    if (seen.has(eventId)) {
      duplicateFound = true;
    }
    seen.add(eventId);
  }

  if (!duplicateFound) {
    throw new Error(`${file} must prove duplicate event_id detection`);
  }
  console.log("Confirmed duplicate event_id detection fixture.");
}

const validators = await compileSchemas();
await validateExamples(validators);
await validateDuplicateFixture();
