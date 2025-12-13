from fastapi import FastAPI
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import text
from database import engine

app = FastAPI()


@app.on_event("startup")
async def startup_event():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            print("Databse is connected Successfully!")
    except SQLAlchemyError as e:
        print("Database connection failed" , e)
        raise e
    

@app.get('/')
async def root():
    return{"message" : "Hello World"}

