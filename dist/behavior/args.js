const COMPOSITION = ["anyOf", "oneOf", "allOf", "not", "$ref", "if", "then", "else"];
const OBJECT_KEYS = new Set([
    "type",
    "properties",
    "required",
    "additionalProperties",
    "title",
    "description",
    "$comment",
    "$schema",
    "$id",
]);
const PROPERTY_KEYS = new Set([
    "type",
    "enum",
    "const",
    "title",
    "description",
    "default",
    "examples",
    "$comment",
]);
export function generateMinimalArgs(schema) {
    if (schema === undefined) {
        return fail("Tool has no inputSchema, so a valid argument object cannot be proven.");
    }
    if (schema === true || schema === false) {
        return fail("Boolean schemas are not proven argument generators.");
    }
    if (hasComposition(schema)) {
        return fail("inputSchema uses anyOf, $ref, or other composition, so arguments are not generated.");
    }
    if (!isClosedObject(schema)) {
        return fail("Minimal arguments are generated only for a closed object inputSchema.");
    }
    const required = requiredNames(schema);
    if (!required.ok)
        return required;
    const properties = asRecord(schema.properties);
    const value = {};
    for (const name of required.names) {
        const property = properties[name];
        if (property === undefined) {
            return fail(`Required property "${name}" has no schema, so a value cannot be proven.`);
        }
        const generated = generateProperty(property, name);
        if (!generated.ok)
            return generated;
        value[name] = generated.value;
    }
    return { ok: true, value };
}
export function requiredPropertyNames(schema) {
    if (schema === undefined || schema === true || schema === false)
        return [];
    if (!isRecord(schema))
        return [];
    const required = schema.required;
    if (!Array.isArray(required))
        return [];
    return required.filter((item) => typeof item === "string" && item.length > 0);
}
function isClosedObject(schema) {
    if (!isObjectType(schema.type))
        return false;
    if (schema.additionalProperties !== false)
        return false;
    for (const key of Object.keys(schema)) {
        if (!OBJECT_KEYS.has(key))
            return false;
    }
    if (schema.properties !== undefined && !isRecord(schema.properties))
        return false;
    return true;
}
function requiredNames(schema) {
    if (schema.required === undefined)
        return { ok: true, names: [] };
    if (!Array.isArray(schema.required)) {
        return fail("inputSchema.required must be an array of property names.");
    }
    const names = [];
    for (const item of schema.required) {
        if (typeof item !== "string" || item.length === 0) {
            return fail("inputSchema.required must contain non-empty strings.");
        }
        names.push(item);
    }
    return { ok: true, names };
}
function generateProperty(schema, name) {
    if (schema === true || schema === false || !isRecord(schema)) {
        return fail(`Required property "${name}" does not have a proven primitive schema.`);
    }
    if (hasComposition(schema)) {
        return fail(`Required property "${name}" uses anyOf, $ref, or other composition.`);
    }
    for (const key of Object.keys(schema)) {
        if (!PROPERTY_KEYS.has(key)) {
            return fail(`Required property "${name}" has keyword "${key}", which is outside the proven subset.`);
        }
    }
    if ("const" in schema) {
        if (!isJsonPrimitive(schema.const)) {
            return fail(`Required property "${name}" has a non-primitive const.`);
        }
        if (!valueMatchesType(schema.const, schema.type)) {
            return fail(`Required property "${name}" const does not match its declared type.`);
        }
        return { ok: true, value: schema.const };
    }
    if ("enum" in schema) {
        if (!Array.isArray(schema.enum) || schema.enum.length === 0) {
            return fail(`Required property "${name}" enum is empty or invalid.`);
        }
        const first = schema.enum[0];
        if (!isJsonPrimitive(first) || !valueMatchesType(first, schema.type)) {
            return fail(`Required property "${name}" enum has no proven primitive value.`);
        }
        return { ok: true, value: first };
    }
    const type = schema.type;
    if (type === "string")
        return { ok: true, value: "mcp-compat" };
    if (type === "number" || type === "integer")
        return { ok: true, value: 1 };
    if (type === "boolean")
        return { ok: true, value: true };
    return fail(`Required property "${name}" must be string, number, integer, boolean, enum, or const.`);
}
function hasComposition(schema) {
    return COMPOSITION.some((key) => key in schema);
}
function isObjectType(type) {
    if (type === "object")
        return true;
    return Array.isArray(type) && type.length === 1 && type[0] === "object";
}
function valueMatchesType(value, type) {
    if (type === undefined)
        return true;
    if (type === "string")
        return typeof value === "string";
    if (type === "boolean")
        return typeof value === "boolean";
    if (type === "number")
        return typeof value === "number";
    if (type === "integer")
        return typeof value === "number" && Number.isInteger(value);
    return false;
}
function isJsonPrimitive(value) {
    return (value === null ||
        typeof value === "string" ||
        typeof value === "boolean" ||
        (typeof value === "number" && Number.isFinite(value)));
}
function asRecord(value) {
    return isRecord(value) ? value : {};
}
function isRecord(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}
function fail(reason) {
    return { ok: false, reason };
}
