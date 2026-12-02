"""Pydantic JSON Schema (2020-12) → OpenAPI 3.0 moslashtirish (drf-spectacular postprocessing hook).

Pydantic `X | None` ni `anyOf: [X, {type: null}]`, `tuple` ni `prefixItems`, `Literal` ni `const`
qilib chiqaradi; OpenAPI 3.0 validatori ularni rad etadi. Hook faqat sxemani o'zgartiradi.
"""

from typing import Any


def _null(schema: Any) -> bool:
    return isinstance(schema, dict) and schema.get("type") == "null"


def _fix(node: Any) -> Any:
    if isinstance(node, list):
        return [_fix(item) for item in node]
    if not isinstance(node, dict):
        return node
    node = {key: _fix(value) for key, value in node.items()}

    for key in ("anyOf", "oneOf"):
        options = node.get(key)
        if isinstance(options, list) and any(_null(option) for option in options):
            rest = [option for option in options if not _null(option)]
            node.pop(key)
            if len(rest) == 1:
                only = rest[0]
                if "$ref" in only:
                    node["allOf"] = [only]
                else:
                    node = {**only, **node}
            else:
                node[key] = rest
            node["nullable"] = True
            if node.get("default", ...) is None:
                node.pop("default")

    if "prefixItems" in node:
        items = node.pop("prefixItems")
        node["items"] = items[0] if all(item == items[0] for item in items) else {}
        node.setdefault("minItems", len(items))
        node.setdefault("maxItems", len(items))

    for exclusive, bound in (("exclusiveMinimum", "minimum"), ("exclusiveMaximum", "maximum")):
        value = node.get(exclusive)
        if isinstance(value, int | float) and not isinstance(value, bool):
            node[bound] = value
            node[exclusive] = True

    if "const" in node:
        node["enum"] = [node.pop("const")]
    return node


def downgrade_pydantic_schemas(result, generator, request, public):
    components = result.get("components", {}).get("schemas", {})
    for name, schema in list(components.items()):
        components[name] = _fix(schema)
    return result
