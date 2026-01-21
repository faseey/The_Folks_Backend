# The Folks - Backend

![Project Architecture](Project-Architecture-Diagram.jpg)

## Introduction
The Folks Backend powers the APIs, business logic, authentication, and AI-driven features for a clothing shopping platform.  

It integrates seamlessly with Flutter and React front-ends, handling payments, orders, inventory, and NLP-to-SQL queries dynamically.

The project uses a **hybrid backend architecture**:

- **Express.js**: Handles JWT authentication, business logic, payments, orders, carts, and user management  
- **FastAPI**: Handles AI/NLP-to-SQL agent for dynamic query processing and execution  
- Both services interact with the same **PostgreSQL (cloud)** database and share storage/email infrastructure.

---
## Frontend Repositories
- Flutter Frontend: [The Folks Flutter App](https://github.com/faseey/The_Folks_App)  
- React Frontend: [The Folks React App](https://github.com/faseey/The_Folks_Frontend)  

You can explore these repositories to see the front-end code, UI structure, and implementation details.

---

## Live Project
- Website: [www.fasih.tech](https://www.fasih.tech)  

Visit the live project to see the application in action.


---

## Features
- User authentication with JWT (signup, login, profile management)  
- Product management APIs (listing, categories, search)  
- Cart and checkout flow with order creation  
- Stripe payment integration for online payments  
- Order history and order details  
- NLP-to-SQL Agent for dynamic search: converts user query to SQL and fetches results via FastAPI  
- Email verification and notifications via Brevo  
- Cloud storage and media management via Cloudinary  
- Error handling and validation for all endpoints  
- API documentation available at `/api-docs`  

---

## Architecture
- **Hybrid Backend Architecture**:  
  - **Express.js**: Core business logic, JWT auth, orders, payments  
  - **FastAPI**: AI/NLP agent for converting natural language queries to SQL  
- Prisma ORM for database modeling and migrations  
- Cloud storage via Cloudinary, email notifications via Brevo  
- Project architecture diagram: `Project-Architecture-Diagram.jpg`  
- Folder structure follows **Model–View–Service** principles for maintainability  

---

## Tech Stack
| Layer | Technology |
|-------|------------|
| Backend Core | Express.js (Node.js) |
| AI/NLP Agent | FastAPI (Python) |
| Database | PostgreSQL (cloud) |
| ORM | Prisma |
| Payments | Stripe |
| Email & Verification | Brevo |
| Storage | Cloudinary |
| Authentication | JWT |
| Frontend Integration | Flutter & React |

---

## Setup / Installation
1. Clone the repository:  
```bash
git clone <repo-url>
cd backend'
```

2. Install dependencies:
```bash
npm install
```

3. Set environment variables (example .env)
```bash
DATABASE_URL=<your-cloud-postgres-url>
JWT_SECRET=<your-secret-key>
STRIPE_KEY=<your-stripe-key>
CLOUDINARY_URL=<your-cloudinary-url>
BREVO_API_KEY=<your-brevo-key>
```

4. Run Prisma migrations
```bash
npx prisma migrate deploy
```

5. Start the server
```bash
npm run dev
```

6. Access API documentation
```bash
http://localhost:<port>/api-docs
```

## Contribution

Follow Model–View–Service architecture for new features

All new endpoints must include proper error handling and validation

Use .env for secrets and avoid committing sensitive keys

## Additional Notes

NLP-to-SQL agent converts user queries into SQL dynamically using FastAPI and LangChain

Prisma migrations are located in prisma/migrations for version-controlled database updates

Payments via Stripe are tested in sandbox environment

Email confirmations and notifications use Brevo transactional templates

Cloudinary is used for storing and serving media

## For More Details
For a deeper understanding of the backend design and implementation:

1. [Beyond the CRUD: Engineering a Reliable E-Commerce Backend](https://faseey.hashnode.dev/beyond-the-crud-engineering-a-reliable-e-commerce-backend)  
2. [Orchestrating a Safe SQL Agent with LangChain, FastAPI, and PostgreSQL](https://faseey.hashnode.dev/orchestrating-a-safe-sql-agent-with-langchain-fastapi-and-postgresql?showSharer=true#heading-2-the-power-of-abstraction-why-langchain)  


Feel free to explore, contribute, or report issues. Any help is appreciated! 🙌

