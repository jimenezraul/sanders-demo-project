// Reads the Studio's schema, so the migration knows which widgets exist, where each one is allowed
// and which fields and options it has. A widget added to the Studio, or removed from it, is seen
// on the next run without changing this file.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

/** Extracts the schema with the Sanity CLI (about 10 seconds) */
export function readStudioSchema({ studioDir, outputFile }) {
  mkdirSync(dirname(outputFile), { recursive: true });
  // The CLI reads --path from the studio folder, even when it starts with "/"
  execFileSync("npx", ["sanity", "schema", "extract", "--path", relative(studioDir, outputFile)], {
    cwd: studioDir,
    stdio: ["ignore", "ignore", "inherit"],
  });
  return createSchema(JSON.parse(readFileSync(outputFile, "utf8")));
}

const literal = (attributes, name) => attributes?.[name]?.value?.value;

export function createSchema(definitions) {
  const types = new Map(definitions.map((definition) => [definition.name, definition]));
  /** Follows "inline" types to the definition they name */
  const resolve = (node) => {
    let current = node;
    while (current?.type === "inline") current = types.get(current.name)?.value;
    return current;
  };
  const optionsOf = (node) => {
    const value = resolve(node);
    return value?.type === "union" ? value.of.map(resolve) : value ? [value] : [];
  };
  /** The fields of an array item: an item of a named type keeps its fields in "rest" */
  const attributesOf = (node) => {
    const value = resolve(node);
    return { ...(value?.rest ? attributesOf(value.rest) : {}), ...(value?.attributes ?? {}) };
  };

  /** The names of the types an array (blockContent, columnContent, pageBuilder...) accepts */
  const membersCache = new Map();
  function members(arrayType) {
    if (!membersCache.has(arrayType)) {
      const array = resolve(types.get(arrayType)?.value);
      membersCache.set(
        arrayType,
        new Set(optionsOf(array?.of).map((option) => literal(attributesOf(option), "_type")).filter(Boolean)),
      );
    }
    return membersCache.get(arrayType);
  }

  /** The text options of a rich text type: { style: [...], listItem: [...] } */
  function blockOptions(arrayType, field) {
    const block = optionsOf(resolve(types.get(arrayType)?.value)?.of).find((option) => literal(attributesOf(option), "_type") === "block");
    return new Set(optionsOf(attributesOf(block)[field]?.value).map((option) => option.value).filter(Boolean));
  }

  const kind = (value) => (Array.isArray(value) ? "array" : value === null ? "null" : typeof value);

  /** Everything in `value` that the schema doesn't have, as "path: problem" */
  function check(node, value, path, problems) {
    if (value === undefined) return;
    const options = optionsOf(node);
    if (!options.length || options.some((option) => option.type === "unknown")) return;
    const candidates = options.filter((option) => option.type === kind(value));
    if (!candidates.length) {
      problems.push(`${path}: is ${kind(value)}, the Studio has ${[...new Set(options.map((option) => option.type))].join(" or ")}`);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => check(candidates[0].of, item, `${path}[${index}]`, problems));
    } else if (kind(value) === "object") {
      const withType = candidates.map(attributesOf).filter((attributes) => {
        const type = literal(attributes, "_type");
        return !type || !value._type || type === value._type;
      });
      if (!withType.length) {
        problems.push(`${path}: "${value._type}" is not allowed here`);
        return;
      }
      const attributes = withType[0];
      for (const [field, item] of Object.entries(value)) {
        if (["_key", "_type", "_id", "_rev", "_createdAt", "_updatedAt", "_weak"].includes(field)) continue;
        if (!attributes[field]) problems.push(`${path}.${field}: no such field in the Studio`);
        else check(attributes[field].value, item, `${path}.${field}`, problems);
      }
    } else if (candidates.every((option) => option.value !== undefined) && !candidates.some((option) => option.value === value)) {
      problems.push(`${path}: "${value}" is not one of the options`);
    }
  }

  return {
    has: (name) => types.has(name),
    hasField: (type, field) => {
      const definition = types.get(type);
      return Boolean((definition?.attributes ?? attributesOf(definition?.value))[field]);
    },
    members,
    blockOptions,
    /** Checks the fields of a document. Returns the problems, none when it fits */
    validate(type, fields) {
      const problems = [];
      const definition = types.get(type);
      if (!definition) return [`${type}: no such document type in the Studio`];
      for (const [field, value] of Object.entries(fields)) {
        if (field.startsWith("_")) continue;
        if (!definition.attributes[field]) problems.push(`${field}: no such field in the Studio`);
        else check(definition.attributes[field].value, value, field, problems);
      }
      return problems;
    },
  };
}
