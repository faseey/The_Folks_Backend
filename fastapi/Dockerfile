FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .


RUN pip install --upgrade pip 
RUN pip install -r requirements.txt


COPY . .

RUN echo $DATABASE_URL


CMD ["uvicorn" ,"app:app" ,"--host" , "0.0.0.0" , "--port" ,"8000"]