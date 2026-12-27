export function validateStructuredContent(schema, value, path = "/structuredContent") {
    return validate(schema, value, path);
}
function validate(schema, value, path) {
    if (schema === true)
        return [];
    if (schema === false) {
        return [{ path, message: "outputSchema rejects every value." }];
    }
    if (!isRecord(schema)) {
        return [{ path, message: "outputSchema is not a usable schema object." }];
    }
    if ("const" in schema && !sameJson(schema.const, value)) {
        return [{ path, message: `Value does not equal const ${shortJson(schema.const)}.` }];
    }
    if (Array.isArray(schema.enum) && !schema.enum.some((item) => sameJson(item, value))) {
        return [{ path, message: "Value is not in the declared enum." }];
    }
    const typeIssue = checkType(schema.type, value, path);
    if (typeIssue)
        return [typeIssue];
    if (isRecord(value) && (schema.type === "object" || schema.type === undefined || hasObjectKeywords(schema))) {
        return validateObject(schema, value, path);
    }
    if (Array.isArray(value) && schema.items !== undefined) {
        const items = schema.items;
        if (items === true || items === false || isRecord(items)) {
            return value.flatMap((item, index) => validate(items, item, `${path}/${index}`));
        }
    }
    return [];
}
function validateObject(schema, value, path) {
    const issues = [];
    const required = Array.isArray(schema.required)
        ? schema.required.filter((item) => typeof item === "string")
        : [];
    const properties = isRecord(schema.properties) ? schema.properties : {};
    for (const name of required) {
        if (!(name in value)) {
            issues.push({
                path: `${path}/${escapePointer(name)}`,
                message: `Required output field "${name}" is missing from structuredContent.`,
            });
        }
    }
    for (const [name, child] of Object.entries(value)) {
        const childSchema = properties[name];
        if (childSchema === undefined)
            continue;
        if (childSchema === true || childSchema === false || isRecord(childSchema)) {
            issues.push(...validate(childSchema, child, `${path}/${escapePointer(name)}`));
        }
    }
    return issues;
}
function checkType(type, value, path) {
    const types = typeSet(type);
    if (!types)
        return undefined;
    if ([...types].some((item) => jsonTypeMatches(item, value)))
        return undefined;
    return {
        path,
        message: `structuredContent has JSON type ${jsonTypeName(value)}, expected ${[...types].sort().join(" | ")}.`,
    };
}
function jsonTypeMatches(type, value) {
    if (type === "string")
        return typeof value === "string";
    if (type === "boolean")
        return typeof value === "boolean";
    if (type === "number")
        return typeof value === "number" && Number.isFinite(value);
    if (type === "integer")
        return typeof value === "number" && Number.isInteger(value);
    if (type === "object")
        return isRecord(value);
    if (type === "array")
        return Array.isArray(value);
    if (type === "null")
        return value === null;
    return false;
}
function jsonTypeName(value) {
    if (value === null)
        return "null";
    if (Array.isArray(value))
        return "array";
    if (typeof value === "number" && Number.isInteger(value))
        return "integer";
    return typeof value;
}
function typeSet(value) {
    if (typeof value === "string")
        return new Set([value]);
    if (Array.isArray(value) && value.every((item) => typeof item === "string"))
        return new Set(value);
    return null;
}
function hasObjectKeywords(schema) {
    return "properties" in schema || "required" in schema;
}
function isRecord(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}
function sameJson(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}
function shortJson(value) {
    const text = JSON.stringify(value);
    return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}
function escapePointer(value) {
    return value.replaceAll("~", "~0").replaceAll("/", "~1");
}
