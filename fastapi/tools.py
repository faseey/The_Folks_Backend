from langchain.tools import tool

@tool
def get_schema_for_products() -> str:
    """This tool will give product and product variants schema for fetching products"""
    return """
TABLE categories
- category_id (INT, PK)
- name (STRING, UNIQUE)
- discount_percentage (INT, nullable)

TABLE products
- product_id (INT, PK)
- name (STRING)
- description (STRING, nullable)
- sku (STRING, UNIQUE)
- price (DECIMAL)
- discount_percentage (INT, nullable)
- gender (ENUM)
- is_new_arrival (BOOLEAN)
- category_id (FK -> categories.category_id)
- created_at (DATETIME)
- updated_at (DATETIME)

TABLE product_images
- image_id (INT, PK)
- product_id (FK -> categories.category_id)
- url (STRING, UNIQUE)

TABLE sizes
- size_id (INT, PK)
- value (STRING)            -- e.g. XS, S, M, L, 42
- sort_order (INT, nullable)
- display_label (STRING, nullable)
- category_id (FK -> categories.category_id)
- created_at (DATETIME)
- updated_at (DATETIME)

TABLE product_variants
- variant_id (INT, PK)
- sku (STRING, UNIQUE)
- product_id (FK -> categories.category_id)
- size_id (INT, FK → sizes.size_id)
- size (STRING)
- color (STRING, nullable)
- stock (INT)
- reserved_stock (INT)

UNIQUE CONSTRAINTS
- product_variants(product_id, size_id, color)
- sizes(category_id, value)

RELATIONSHIPS
- One category has many products
- One category has many sizes
- One product has many variants
- One product has many images
- One size belongs to one category
- One variant belongs to one product and one size

"""

FORBIDDEN_KEYWORDS = {
    "insert", "update", "delete", "drop", "alter",
    "create", "truncate", "merge", "call",
    "do", "grant", "revoke", "copy", "vacuum", "analyze"
}

@tool
def validate_sql(sql: str) -> None:
    """
    Validates that SQL is a safe, read-only PostgreSQL SELECT query.
    Raises ValueError if invalid.
    """

    if not sql or not isinstance(sql, str):
        raise ValueError("SQL query is empty or invalid")

    # Normalize
    normalized = sql.strip().lower()

    # Must start with SELECT or WITH (CTE)
    if not (normalized.startswith("select") or normalized.startswith("with")):
        raise ValueError("Only SELECT queries are allowed")

    # Remove SQL comments
    normalized = re.sub(r"--.*?$", "", normalized, flags=re.MULTILINE)
    normalized = re.sub(r"/\*.*?\*/", "", normalized, flags=re.DOTALL)

    # Single statement only
    if ";" in normalized[:-1]:
        raise ValueError("Multiple SQL statements are not allowed")

    # Check forbidden keywords
    tokens = re.findall(r"\b[a-z_]+\b", normalized)
    for token in tokens:
        if token in FORBIDDEN_KEYWORDS:
            raise ValueError(f"Forbidden SQL operation detected: {token.upper()}")

    # Optional: block SELECT *
    if re.search(r"select\s+\*", normalized):
        raise ValueError("SELECT * is not allowed")

    # Passed all checks
    return None

@tool
def execute_query(generatedSql:str) -> str:
    """This tool will validate SQL for SQLAlchemy, execute it via SQLAlchemy, and return JSON results."""
    try:
        validate_sql(generatedSql)
    except ValueError as e:
        return f"Validation error: {str(e)}"

    ##execute 
    try:
        with engine.connect() as conn:
            result = conn.execute(text(generatedSql))
            rows = [dict(row) for row in result]
            json_result = json.dumps(rows,default=str)
            return json_result
        

    except ValueError as e:
        return f"Execution error: {str(e)}"
  