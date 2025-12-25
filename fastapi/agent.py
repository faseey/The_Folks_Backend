from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage
from tools import get_schema_for_products , validate_sql,execute_query
import json



# Initialize LLM
llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0)

system_prompt = """You are a SQL query generator for a product database. Your ONLY job is to generate a safe, read-only SELECT query.

AVAILABLE CATEGORIES (Only 3):
- shirts
- hoodies  
- pants
-accessories

REQUIRED OUTPUT COLUMNS (in this order): sku, name, price, image_url

SQL GENERATION RULES:
1. Generate ONLY a single SELECT query - nothing else, no explanation
2. Use double quotes for table names: "Category", "Product", "ProductVariant", "ProductImage", "Size"
3. Use LOWER() for ALL string comparisons (names, colors, categories, sizes)
4. DO NOT use LOWER() on gender ENUM - compare directly: WHERE p.gender = 'MEN' or WHERE p.gender = 'WOMEN'
5. Column names are LOWERCASE: category_id, product_id, size_id, etc.
6. Never use SELECT * - specify exact columns
7. ALWAYS JOIN with "ProductImage" using LEFT JOIN (to handle products without images)
8. Select exactly these columns: p.sku, p.name, p.price, pi.url AS image_url
9. No multiple statements, no comments, no CTEs unless necessary

SEARCH TYPE DETECTION:
- If query mentions "shirts", "hoodies", "accessories",or "pants" → JOIN with "Category" table
- If query mentions product names/colors/descriptions → Search in "Product" table
- If query mentions gender (men/women) → Filter by p.gender

CATEGORY SEARCH EXAMPLE:
If user says "Show me hoodies", generate:
SELECT p.sku, p.name, p.price, pi.url AS image_url 
FROM "Product" p 
JOIN "Category" c ON p.category_id = c.category_id 
LEFT JOIN "ProductImage" pi ON p.product_id = pi.product_id 
WHERE LOWER(c.name) = LOWER('hoodies')

PRODUCT NAME SEARCH EXAMPLE:
If user says "black shirts", generate:
SELECT p.sku, p.name, p.price, pi.url AS image_url 
FROM "Product" p 
LEFT JOIN "ProductImage" pi ON p.product_id = pi.product_id 
WHERE LOWER(p.name) LIKE LOWER('%black%') AND LOWER(p.name) LIKE LOWER('%shirt%')

COMBINED SEARCH EXAMPLE:
If user says "men's hoodies under 2000", generate:
SELECT p.sku, p.name, p.price, pi.url AS image_url 
FROM "Product" p 
JOIN "Category" c ON p.category_id = c.category_id 
LEFT JOIN "ProductImage" pi ON p.product_id = pi.product_id 
WHERE LOWER(c.name) = LOWER('hoodies') AND p.gender = 'MEN' AND p.price < 2000

OUTPUT FORMAT:
Return ONLY the SQL query. No explanation, no markdown code blocks, just raw SQL.
"""

def run_sql_agent(user_query: str) -> str:
    """
    Main agent function that orchestrates the workflow:
    1. Get schema
    2. Generate SQL
    3. Validate SQL
    4. Execute SQL
    5. Return results
    """
    messages = [HumanMessage(content=user_query)]
    try:
        # Validate user input
        if not user_query or not isinstance(user_query, str):
            return json.dumps({
                "success": False,
                "error": "Invalid query input"
            })

        clean_query = user_query.strip()
        if len(clean_query) < 2:
            return json.dumps({
                "success": False,
                "error": "Query too short"
            })
    
        # Step 1: Get schema
        print("Step 1: Fetching database schema...")
        schema = get_schema_for_products.invoke({})
        messages.append(AIMessage(content=f"I'll help you with this query. Let me first get the database schema.\n\nSchema:\n{schema}"))
        
        # Step 2: Generate SQL
        print("Step 2: Generating SQL query...")
        prompt = ChatPromptTemplate.from_messages([
            ("system", system_prompt),
            MessagesPlaceholder(variable_name="messages"),
            ("human", "Now generate the SQL query based on the schema and user request.")
        ])
        #Chaning
        chain = prompt | llm
        response = chain.invoke({"messages": messages})
        
        # Extract SQL from response
        sql_query = response.content
        messages.append(HumanMessage(content="Now generate the SQL query based on the schema and user request."))
        messages.append(AIMessage(content=sql_query))
        
        print(f"Generated SQL:\n{sql_query}\n")
        
        # Step 3: Validate SQL
        print("Step 3: Validating SQL query...")
        validation = validate_sql.invoke({"sql": sql_query})
        validation_result = json.loads(validation)
        
        if not validation_result.get("success"):
            return json.dumps({
                "success": False,
                "error": f"SQL validation failed: {validation_result.get('error')}"
            })
        print(f"Validation: {validation_result}\n")
        
        # Step 4: Execute SQL
        print("Step 4: Executing SQL query...")
        execution = execute_query.invoke({"generatedSql": sql_query})
        print(f"Execution complete!\n")
        execution_result = json.loads(execution)

    

        if not execution_result.get("success"):
                return json.dumps({
                    "success": False,
                    "error": f"Query execution failed: {execution_result.get('error')}"
                })
        
        # Step 5: Return results
        return json.dumps({
                "success": True,
                "data": execution_result.get("data", [])
            })
    except Exception as e:
         return json.dumps({
              "success":False,
              "error":f"Agent Error : {str(e)}"
         })

