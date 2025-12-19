from decimal import Decimal
from datetime import datetime
from langchain.tools import tool
import json
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from database import engine
import re

def json_serializer(obj):
    if isinstance(obj, Decimal):
        return float(obj)
    elif isinstance(obj, datetime):
        return obj.isoformat()
    raise TypeError(f"Type {type(obj)} not serializable")

@tool
def get_schema_for_products() -> str:
    """This tool will give product and product variants schema for fetching products"""
    return """
AVAILABLE CATEGORIES (Only 3 exist):
- "shirts" → uses Clothing size group (XS, S, M, L, XL, XXL)
- "hoodies" → uses Clothing size group (XS, S, M, L, XL, XXL)
- "pants" → uses Pants size group (28, 30, 32, 34, 36)

Use these exact category names when filtering by category.

TABLE "Category"
- category_id (INT, PK)
- name (STRING, UNIQUE) - Values: 'shirts', 'hoodies', 'pants'
- discount_percentage (INT, nullable)
- size_group_id (INT, FK -> SizeGroup.size_group_id)

TABLE "SizeGroup"
- size_group_id (INT, PK)
- name (STRING, UNIQUE) - Values: 'Clothing', 'Pants'
- description (STRING, nullable)
- created_at (DATETIME)
- updated_at (DATETIME)

Existing SizeGroups:
  1 | Clothing | Sizes for shirts and hoodies
  2 | Pants    | Numeric sizes for pants

TABLE "Product"
- product_id (INT, PK)
- name (STRING) - Product name/description/color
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
- value (STRING) - e.g., "XS", "S", "M", "L", "28", "30", "32"
- sort_order (INT, nullable)
- display_label (STRING, nullable)
- size_group_id (INT, FK -> SizeGroup.size_group_id)
- created_at (DATETIME)
- updated_at (DATETIME)

Existing Sizes:
  Clothing sizes (size_group_id: 1): XS(1), S(2), M(3), L(4), XL(5), XXL(6)
  Pants sizes (size_group_id: 2): 28(7), 30(8), 32(9), 34(10), 36(11)

TABLE "ProductVariant"
- variant_id (INT, PK)
- sku (STRING, UNIQUE)
- product_id (INT, FK -> Product.product_id)
- size_id (INT, FK -> Size.size_id)
- color (STRING, nullable)
- stock (INT, default: 0)
- totalstock (INT)
- reservedStock (INT, default: 0)

UNIQUE CONSTRAINTS
- ProductVariant(product_id, size_id, color)
- Size(size_group_id, value)

RELATIONSHIPS
- One Category has many Products
- One Category belongs to one SizeGroup
- One SizeGroup has many Categories
- One SizeGroup has many Sizes
- One Product has many ProductVariants
- One Product has many ProductImages
- One Size belongs to one SizeGroup
- One ProductVariant belongs to one Product and one Size

SEARCH PATTERNS:

1. Search by product name:
   WHERE LOWER(p.name) LIKE LOWER('%search_term%')
   - For skin color queries: extract only the COLOR word (beige, ivory, tan, nude, etc.), not the phrase "skin colour"
   - Example: "skin colour" → search for '%beige%' or '%nude%' only

2. Search by category:
   JOIN "Category" c ON p.category_id = c.category_id
   WHERE LOWER(c.name) IN ('shirts', 'hoodies', 'pants')

3. Filter by gender:
   WHERE p.gender = 'MEN' OR p.gender = 'WOMEN'

4. Filter by size:
   JOIN "ProductVariant" pv ON p.product_id = pv.product_id
   JOIN "Size" s ON pv.size_id = s.size_id
   WHERE s.value = 'M'  -- or '30' for pants

5. Get sizes for a category:
   SELECT s.* FROM "Size" s
   JOIN "SizeGroup" sg ON s.size_group_id = sg.size_group_id
   JOIN "Category" c ON c.size_group_id = sg.size_group_id
   WHERE c.name = 'shirts'  -- returns: XS, S, M, L, XL, XXL

6. Always include images:
   LEFT JOIN "ProductImage" pi ON p.product_id = pi.product_id

7. Recommended SELECT columns:
   SELECT 
     p.sku, 
     p.name, 
     p.price,
     p.gender,
     c.name AS category_name,
     pi.url AS image_url
   FROM "Product" p
   JOIN "Category" c ON p.category_id = c.category_id
   LEFT JOIN "ProductImage" pi ON p.product_id = pi.product_id

EXAMPLE QUERY: Get all men's shirts with available sizes
SELECT 
  p.product_id,
  p.name,
  p.price,
  c.name AS category,
  s.value AS size,
  pv.stock,
  pi.url AS image_url
FROM "Product" p
JOIN "Category" c ON p.category_id = c.category_id
JOIN "ProductVariant" pv ON p.product_id = pv.product_id
JOIN "Size" s ON pv.size_id = s.size_id
LEFT JOIN "ProductImage" pi ON p.product_id = pi.product_id
WHERE c.name = 'shirts' 
  AND p.gender = 'MEN'
  AND pv.stock > 0
ORDER BY s.sort_order;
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
            return json.dumps({"success": False, "error": "SQL query is empty or invalid"})


        # Remove markdown code blocks if present
        sql = sql.replace("```sql", "").replace("```", "").strip()
        
        normalized = sql.strip().lower()

        if not (normalized.startswith("select") or normalized.startswith("with")):
            return json.dumps({"success": False, "error":"Invalid Query"})

        # Remove SQL comments
        normalized = re.sub(r"--.*?$", "", normalized, flags=re.MULTILINE)
        normalized = re.sub(r"/\*.*?\*/", "", normalized, flags=re.DOTALL)

        # Remove trailing semicolon before checking for multiple statements
        normalized_no_semicolon = normalized.rstrip(";").strip()
        
        # Check for multiple statements (semicolon not at the end)
        if ";" in normalized_no_semicolon:
            return json.dump({"success": False, "error" :"multiple queries not allowed"})

        # Check forbidden keywords
        tokens = re.findall(r"\b[a-z_]+\b", normalized)
        for token in tokens:
            if token in FORBIDDEN_KEYWORDS:
                return json.dump({"success": False ,"error":"Only Select Queries are allowed"})

        # Block SELECT *
        if re.search(r"select\s+\*", normalized):
            return json.dumps({"success": False,"error":"SELECT * is not allowed"})
        
        print("validations passed")
        return json.dumps({"success": True, "message": "SQL validation passed"})

    except Exception as e:
        return json.dumps({"success": False, "error": f"Validation error: {str(e)}"})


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
            
            json_result = json.dumps({"success": True, "data" :rows},default=json_serializer)
            return json_result

    except SQLAlchemyError as e:
        return json.dumps({"success": False, "error": f"Database error: {str(e)}"})
    except Exception as e:
        return json.dumps({"success": False, "error": f"Execution error: {str(e)}"})

