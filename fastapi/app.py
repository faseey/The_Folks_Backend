from fastapi import FastAPI , HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import text
from fastapi.middleware.cors import CORSMiddleware
from database import engine
from agent import run_sql_agent
from pydantic import BaseModel
import json


app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://folks.faseey.me"],  # In production, replace with specific origins like ["http://localhost:3000"]
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods including OPTIONS
    allow_headers=["*"],  # Allows all headers
)

class SearchQuery(BaseModel):
    query: str




@app.on_event("startup")
async def startup_event():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            print("Databse is connected Successfully!")
    except SQLAlchemyError as e:
        print("Database connection failed" , e)
        raise e
    
@app.post('/api/product/search')
async def search_product(search: SearchQuery):
    try:
        query = search.query.strip()

        if not query or len(query) < 4:
            raise HTTPException(
                status_code=400,
                detail="Search query must be at least 4 characters long"
            )

        result = run_sql_agent(query)

        print("AGENT RESULT:", repr(result))
        print("RESULT TYPE:", type(result))

        data = json.loads(result)

        print("PARSED DATA:", data)

        return {
            "success": True,
            "data": data
        }

    except HTTPException:
        raise

    except Exception as e:
        print("SEARCH ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail=f"Search Failed: {str(e)}"
        )

