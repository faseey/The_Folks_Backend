from sqlalchemy import text
from database import engine
import json

def test_db_connection():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        print("✅ Database connected successfully!")
        return True
    except Exception as e:
        print(f"❌ Database connection failed: {e}")
        return False

def execute_query(sql: str) -> str:
    """Execute SQL and return JSON results"""
    try:
        # Remove markdown code blocks
        sql = sql.replace("```sql", "").replace("```", "").strip()
        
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
            
            json_result = json.dumps(rows, default=str, indent=2)
            return json_result
    except Exception as e:
        return f"Execution error: {str(e)}"

if __name__ == "__main__":
    # Test 1: Connection
    if not test_db_connection():
        exit(1)
    
    # Test 2: Simple query - just count
    print("\n📝 Test 1: Count categories")
    query1 = 'SELECT COUNT(*) as total FROM "Category";'
    print(f"Query: {query1}")
    result1 = execute_query(query1)
    print(f"Result: {result1}\n")
    
    # Test 3: Product query - NO UPPER()
    print("📝 Test 2: Products for men")
    query2 = '''SELECT p.product_id, p.name, p.gender
FROM "Product" p
WHERE p.gender = 'MEN'
LIMIT 5;'''
    print(f"Query: {query2}")
    result2 = execute_query(query2)
    print(f"Result: {result2}\n")
    
    # Test 4: Complex query with joins
    print("📝 Test 3: Black shirts for men")
    query3 = '''SELECT 
  p.product_id,
  p.name AS product_name,
  pv.color,
  s.value AS size
FROM "Product" p
JOIN "Category" c ON p.category_id = c.category_id
JOIN "ProductVariant" pv ON p.product_id = pv.product_id
JOIN "Size" s ON pv.size_id = s.size_id
WHERE 
  LOWER(c.name) = LOWER('shirts') 
  AND p.gender = 'MEN' 
  AND LOWER(pv.color) = LOWER('black')
LIMIT 10;'''
    print(f"Query: {query3}")
    result3 = execute_query(query3)
    print(f"Result: {result3}")