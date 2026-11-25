"""Tree-sitter extraction for the languages used by Digital Tailor.

Only source text is parsed. No project code is imported, executed, built, or
tested. JavaScript, JSX, TypeScript, TSX, and SQL are supported directly;
other source-like files are represented as file nodes without symbol ranges.
"""

from __future__ import annotations

import re
import threading
from dataclasses import dataclass, field
from pathlib import Path

import tree_sitter_javascript as tree_sitter_javascript
import tree_sitter_typescript as tree_sitter_typescript
from tree_sitter import Language, Node, Parser

SUPPORTED_TREE_SITTER_LANGUAGES = {"javascript", "jsx", "typescript", "tsx"}

JSX_NODE_TYPES = {
    "jsx_element",
    "jsx_self_closing_element",
    "jsx_fragment",
    "jsx_opening_element",
    "jsx_closing_element",
}

ROUTE_METHODS = {"get", "post", "put", "patch", "delete", "options", "head", "use", "all"}
ROUTE_RECEIVERS = {"app", "router", "server", "api", "route"}

_CREATE_TABLE_RE = re.compile(
    r"(?im)^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`\"\[]?([\w.]+)[`\"\]]?"
)


@dataclass(slots=True)
class ImportRef:
    specifier: str
    line: int
    column: int


@dataclass(slots=True)
class ParsedSymbol:
    name: str
    kind: str
    start_line: int
    start_column: int
    end_line: int
    end_column: int
    signature: str
    exported: bool = False
    metadata: dict[str, object] = field(default_factory=dict)


@dataclass(slots=True)
class ParsedFile:
    imports: list[ImportRef] = field(default_factory=list)
    symbols: list[ParsedSymbol] = field(default_factory=list)
    has_parse_error: bool = False


_PARSER_LOCAL = threading.local()


def _get_parser(language: str) -> Parser:
    parsers: dict[str, Parser] = getattr(_PARSER_LOCAL, "parsers", None) or {}
    if not parsers:
        _PARSER_LOCAL.parsers = parsers
    if language in parsers:
        return parsers[language]

    if language in {"javascript", "jsx"}:
        grammar = Language(tree_sitter_javascript.language())
    elif language == "typescript":
        grammar = Language(tree_sitter_typescript.language_typescript())
    elif language == "tsx":
        grammar = Language(tree_sitter_typescript.language_tsx())
    else:  # pragma: no cover - guarded by the scanner
        raise ValueError(f"Unsupported tree-sitter language: {language}")
    parser = Parser(grammar)
    parsers[language] = parser
    return parser


def language_for_extension(extension: str) -> str | None:
    """Return the display language for a scanned file extension."""
    return {
        ".js": "JavaScript",
        ".mjs": "JavaScript",
        ".cjs": "JavaScript",
        ".jsx": "JSX",
        ".ts": "TypeScript",
        ".tsx": "TSX",
        ".css": "CSS",
        ".scss": "SCSS",
        ".html": "HTML",
        ".json": "JSON",
        ".sql": "SQL",
        ".md": "Markdown",
    }.get(extension.lower())


def tree_sitter_language_for_path(path: Path) -> str | None:
    return {
        ".js": "javascript",
        ".mjs": "javascript",
        ".cjs": "javascript",
        ".jsx": "jsx",
        ".ts": "typescript",
        ".tsx": "tsx",
    }.get(path.suffix.lower())


def parse_source(path: Path, source: bytes) -> ParsedFile:
    """Parse one file and return imports plus meaningful top-level symbols."""
    language = tree_sitter_language_for_path(path)
    if language is None:
        if path.suffix.lower() == ".sql":
            return ParsedFile(symbols=_parse_sql_symbols(source))
        return ParsedFile()

    try:
        tree = _get_parser(language).parse(source)
    except Exception:  # pragma: no cover - parser failure is reported as a warning
        return ParsedFile(has_parse_error=True)

    root = tree.root_node
    parsed = ParsedFile(has_parse_error=bool(getattr(root, "has_error", False)))
    _walk_imports(root, source, parsed.imports)
    _walk_symbols(root, source, parsed.symbols, path)
    return parsed


def _walk_imports(root: Node, source: bytes, imports: list[ImportRef]) -> None:
    stack = [root]
    while stack:
        node = stack.pop()
        if node.type in {"import_statement", "export_statement"}:
            source_node = node.child_by_field_name("source")
            if source_node is None:
                source_node = _first_child_of_type(node, "string")
            specifier = _string_value(source_node, source)
            if specifier:
                imports.append(
                    ImportRef(
                        specifier=specifier,
                        line=node.start_point[0] + 1,
                        column=node.start_point[1] + 1,
                    )
                )
        elif node.type == "call_expression":
            function_node = node.child_by_field_name("function")
            function_name = _node_text(function_node, source) if function_node else ""
            if function_name in {"require", "import"}:
                arguments = node.child_by_field_name("arguments")
                first_argument = arguments.children[0] if arguments else None
                specifier = _string_value(first_argument, source)
                if specifier:
                    imports.append(
                        ImportRef(
                            specifier=specifier,
                            line=node.start_point[0] + 1,
                            column=node.start_point[1] + 1,
                        )
                    )
        stack.extend(reversed(node.children))


def _walk_symbols(
    root: Node,
    source: bytes,
    symbols: list[ParsedSymbol],
    path: Path,
) -> None:
    for child in root.children:
        _extract_statement(child, source, symbols, path, exported=False)

    # Route registrations can be nested inside setup functions, so inspect the
    # full tree for calls such as `router.get("/orders", handler)`.
    stack = [root]
    while stack:
        node = stack.pop()
        if node.type == "call_expression":
            route = _route_from_call(node, source)
            if route is not None:
                symbols.append(route)
        stack.extend(reversed(node.children))


def _extract_statement(
    node: Node,
    source: bytes,
    symbols: list[ParsedSymbol],
    path: Path,
    *,
    exported: bool,
) -> None:
    if node.type == "export_statement":
        declaration = node.child_by_field_name("declaration")
        if declaration is not None:
            _extract_statement(declaration, source, symbols, path, exported=True)
        return

    if node.type in {"function_declaration", "generator_function_declaration"}:
        name_node = node.child_by_field_name("name")
        name = _node_text(name_node, source) if name_node else ""
        if name:
            is_component = _looks_like_component(name, node, source, path)
            symbols.append(
                _make_symbol(
                    node,
                    source,
                    name=name,
                    kind="component" if is_component else "function",
                    exported=exported,
                )
            )
        return

    if node.type == "class_declaration":
        name_node = node.child_by_field_name("name")
        name = _node_text(name_node, source) if name_node else ""
        if name:
            is_component = _looks_like_component(name, node, source, path)
            symbols.append(
                _make_symbol(
                    node,
                    source,
                    name=name,
                    kind="component" if is_component else "class",
                    exported=exported,
                )
            )
        return

    if node.type in {"lexical_declaration", "variable_declaration"}:
        for declarator in node.children:
            if declarator.type != "variable_declarator":
                continue
            name_node = declarator.child_by_field_name("name")
            value_node = declarator.child_by_field_name("value")
            name = _node_text(name_node, source) if name_node else ""
            if not name or value_node is None:
                continue
            if value_node.type not in {
                "arrow_function",
                "function_expression",
                "generator_function",
                "class",
            }:
                continue
            is_component = _looks_like_component(name, value_node, source, path)
            kind = "component" if is_component else "function"
            if value_node.type == "class":
                kind = "component" if is_component else "class"
            symbols.append(
                _make_symbol(
                    declarator,
                    source,
                    name=name,
                    kind=kind,
                    exported=exported,
                )
            )
        return

    if node.type in {"interface_declaration", "type_alias_declaration", "enum_declaration"}:
        name_node = node.child_by_field_name("name")
        name = _node_text(name_node, source) if name_node else ""
        if name:
            symbols.append(
                _make_symbol(
                    node,
                    source,
                    name=name,
                    kind="type",
                    exported=exported,
                )
            )


def _make_symbol(
    node: Node,
    source: bytes,
    *,
    name: str,
    kind: str,
    exported: bool,
    metadata: dict[str, object] | None = None,
) -> ParsedSymbol:
    signature = _first_line(source, node)
    return ParsedSymbol(
        name=name,
        kind=kind,
        start_line=node.start_point[0] + 1,
        start_column=node.start_point[1] + 1,
        end_line=node.end_point[0] + 1,
        end_column=node.end_point[1] + 1,
        signature=signature,
        exported=exported,
        metadata=metadata or {},
    )


def _looks_like_component(name: str, node: Node, source: bytes, path: Path) -> bool:
    if not name or not name[0].isupper():
        return False
    if _contains_jsx(node):
        return True
    return path.suffix.lower() in {".jsx", ".tsx"}


def _contains_jsx(node: Node) -> bool:
    stack = [node]
    while stack:
        current = stack.pop()
        if current.type in JSX_NODE_TYPES:
            return True
        stack.extend(current.children)
    return False


def _route_from_call(node: Node, source: bytes) -> ParsedSymbol | None:
    function_node = node.child_by_field_name("function")
    if function_node is None or function_node.type != "member_expression":
        return None

    object_node = function_node.child_by_field_name("object")
    property_node = function_node.child_by_field_name("property")
    if object_node is None or property_node is None:
        return None

    receiver = _node_text(object_node, source).strip()
    method = _node_text(property_node, source).strip().lower()
    if method not in ROUTE_METHODS:
        return None
    if receiver.lower() not in ROUTE_RECEIVERS and not receiver.lower().endswith(
        ("router", "routes", "app")
    ):
        return None

    arguments = node.child_by_field_name("arguments")
    path_value = ""
    if arguments is not None:
        for child in arguments.children:
            path_value = _string_value(child, source)
            if path_value:
                break

    label = f"{method.upper()} {path_value}".strip()
    return _make_symbol(
        node,
        source,
        name=label,
        kind="route",
        exported=False,
        metadata={"route_method": method.upper(), "route_path": path_value},
    )


def _parse_sql_symbols(source: bytes) -> list[ParsedSymbol]:
    text = source.decode("utf-8", "replace")
    symbols: list[ParsedSymbol] = []
    for match in _CREATE_TABLE_RE.finditer(text):
        table_name = match.group(1).strip('`"[]')
        line = text.count("\n", 0, match.start()) + 1
        first_line = text[match.start() :].splitlines()[0].strip()
        symbols.append(
            ParsedSymbol(
                name=table_name,
                kind="table",
                start_line=line,
                start_column=1,
                end_line=line,
                end_column=len(first_line) + 1,
                signature=first_line[:180],
                metadata={"table_name": table_name},
            )
        )
    return symbols


def _first_child_of_type(node: Node, node_type: str) -> Node | None:
    return next((child for child in node.children if child.type == node_type), None)


def _string_value(node: Node | None, source: bytes) -> str:
    if node is None:
        return ""
    raw = _node_text(node, source).strip()
    if len(raw) >= 2 and raw[0] in {'"', "'", "`"} and raw[-1] == raw[0]:
        return raw[1:-1]
    return ""


def _node_text(node: Node | None, source: bytes) -> str:
    if node is None:
        return ""
    return source[node.start_byte : node.end_byte].decode("utf-8", "replace")


def _first_line(source: bytes, node: Node) -> str:
    text = _node_text(node, source).strip()
    if not text:
        return ""
    return " ".join(text.splitlines()[0].split())[:180]
