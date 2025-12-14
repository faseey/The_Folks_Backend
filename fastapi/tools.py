from langchain.tools import tool
import json
from sqlalchemy import text
from database import engine
import re

@tool
def get_schema_for_products() -> str:
    """This tool will give product and product variants schema for fetching products"""
    return """
TABLE "Category"
- category_id (INT, PK)
- name (STRING, UNIQUE)
- discount_percentage (INT, nullable)

TABLE "Product"
- product_id (INT, PK)
- name (STRING)
- description (STRING, nullable)
- sku (STRING, UNIQUE)
- price (DECIMAL)
- discount_percentage (INT, nullable)
- gender (ENUM: 'MEN', 'WOMEN')
- is_new_arrival (BOOLEAN, default: false)
- category_id (INT, FK -> Category.category_id)
- created_at (DATETIME)
- updated_at (DATETIME)

TABLE "ProductImage"
- image_id (INT, PK)
- product_id (INT, FK -> Product.product_id)
- url (STRING, UNIQUE)

TABLE "Size"
- size_id (INT, PK)
- value (STRING) - e.g., "XS", "S", "M", "L", "42"
- sort_order (INT, nullable)
- display_label (STRING, nullable)
- category_id (INT, FK -> Category.category_id)
- created_at (DATETIME)
- updated_at (DATETIME)

TABLE "ProductVariant"
- variant_id (INT, PK)
- sku (STRING, UNIQUE)
- product_id (INT, FK -> Product.product_id)
- size_id (INT, FK -> Size.size_id)
- size (STRING) - e.g., "XS", "S", "M", "L"
- color (STRING, nullable)
- stock (INT, default: 0)
- reservedStock (INT, default: 0)

UNIQUE CONSTRAINTS
- "ProductVariant"(product_id, size_id, color)
- "Size"(category_id, value)

RELATIONSHIPS
- One Category has many Products
- One Category has many Sizes
- One Product has many ProductVariants
- One Product has many ProductImages
- One Size belongs to one Category
- One ProductVariant belongs to one Product and one Size
"""
FORBIDDEN_KEYWORDS = {
    "insert", "update", "delete", "drop", "alter",
    "create", "truncate", "merge", "call",
    "do", "grant", "revoke", "copy", "vacuum", "analyze"
}

@tool
def validate_sql(sql: str) -> str:
    """
    Validates that SQL is a safe, read-only PostgreSQL SELECT query.
    Returns success message or error details.
    """
    try:
        if not sql or not isinstance(sql, str):
            raise ValueError("SQL query is empty or invalid")

        # Remove markdown code blocks if present
        sql = sql.replace("```sql", "").replace("```", "").strip()
        
        normalized = sql.strip().lower()

        if not (normalized.startswith("select") or normalized.startswith("with")):
            raise ValueError("Only SELECT queries are allowed")

        # Remove SQL comments
        normalized = re.sub(r"--.*?$", "", normalized, flags=re.MULTILINE)
        normalized = re.sub(r"/\*.*?\*/", "", normalized, flags=re.DOTALL)

        # Remove trailing semicolon before checking for multiple statements
        normalized_no_semicolon = normalized.rstrip(";").strip()
        
        # Check for multiple statements (semicolon not at the end)
        if ";" in normalized_no_semicolon:
            raise ValueError("Multiple SQL statements are not allowed")

        # Check forbidden keywords
        tokens = re.findall(r"\b[a-z_]+\b", normalized)
        for token in tokens:
            if token in FORBIDDEN_KEYWORDS:
                raise ValueError(f"Forbidden SQL operation detected: {token.upper()}")

        # Block SELECT *
        if re.search(r"select\s+\*", normalized):
            raise ValueError("SELECT * is not allowed")

        return "SQL validation passed. Query is safe to execute."

    except ValueError as e:
        return f"Validation error: {str(e)}"

@tool
def execute_query(generatedSql: str) -> str:
    """
    Executes a SQL query and returns JSON results.
    """
    try:
        # Remove markdown code blocks if present
        sql = generatedSql.replace("```sql", "").replace("```", "").strip()
        
        with engine.connect() as conn:
            result = conn.execute(text(sql))
            # Get column names
            columns = result.keys()
            # Convert rows to dictionaries properly
            rows = []
            for row in result:
                row_dict = {}
                for i, col in enumerate(columns):
                    row_dict[col] = row[i]
                rows.append(row_dict)
            
            json_result = json.dumps(rows, default=str)
            return json_result

    except Exception as e:
        return f"Execution error: {str(e)}"
