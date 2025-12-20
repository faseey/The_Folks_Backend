require("dotenv").config();
const cors = require("cors");
const express = require("express")
const cookieParser = require('cookie-parser')
const prisma = require("./config/database");
const PORT = process.env.PORT || 3000;
const app = express();
const {checkForAuthenticationCookie , adminOnly} = require("./middlewares/authentication")
const {dbMiddleware} = require("./middlewares/dbMiddleware.js")
const swaggerUi = require('swagger-ui-express')
const swaggerDocument = require('./swagger-output.json')

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

//cors
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
}));

//USER ROUTES//
const userRoutes = require("./routes/user/user.js");
const productRoutes = require("./routes/user/product");
const cartRoutes = require("./routes/user/cart");
const orderRoutes = require("./routes/user/order");
//ADMINROUTES
const adminRoutes = require("./routes/admin/adminauth.js")
const dashboardRoutes = require("./routes/admin/dashboard.js")
const adminUserRoutes = require("./routes/admin/user_management.js")
const adminOrderRoutes = require("./routes/admin/order_management.js")
const adminCategoryRoutes = require("./routes/admin/category_management.js")
const adminProductRoutes = require("./routes/admin/product_management.js")



const paymentWebhookRouter = require("./routes/user/paymentWebhook");
const {handleWebhook} = require("./controllers/user/payment.js");
const { initializeCronJobs } = require("./services/cronjobs"); 
const errorHandler = require("./middlewares/errorhandler.js")


app.post(
  "/api/payment/webhook",
  express.raw({ type: "application/json" }),
  handleWebhook
);

//MIDDLEWARES//
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 
app.use(cookieParser());
app.use(checkForAuthenticationCookie("token"));
app.use(dbMiddleware);


//USER ENDPOINTS
app.use("/api/user" , userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/payment", paymentWebhookRouter);

//ADMIN ENDPOINTS
app.use("/api/admin" ,adminRoutes);
app.use("/api/admin/dashboard" ,adminOnly,dashboardRoutes);
app.use("/api/admin/users" ,adminOnly,adminUserRoutes);
app.use("/api/admin/orders" ,adminOnly,adminOrderRoutes)
app.use("/api/admin/category",adminOnly,adminCategoryRoutes)
app.use("/api/admin/product",adminOnly,adminProductRoutes)

//CRON JOB

initializeCronJobs();
//EXIT

process.on('SIGINT', async () => {
  console.log('\n Shutting down gracefully...');
  await prisma.$disconnect();
  console.log(' Database disconnected');
  process.exit(0);
});

app.listen(PORT,() =>{console.log(`Server started at port : ${PORT}`)
})

app.use(errorHandler);
