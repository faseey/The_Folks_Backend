require("dotenv").config();
const cors = require("cors");
const express = require("express")
const cookieParser = require('cookie-parser')
const prisma = require("./config/database");
const PORT = process.env.PORT || 3000;
const app = express();
const {checkForAuthenticationCookie , adminOnly , userOnly} = require("./middlewares/authentication")
const swaggerUi = require('swagger-ui-express')
const swaggerDocument = require('./swagger-output.json')

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

//cors
app.use(cors({
  origin: process.env.FRONTEND_URL||"http://localhost:5173",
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


//USER ENDPOINTS
app.use("/api/user" ,checkForAuthenticationCookie("token"), userRoutes);
app.use("/api/products", checkForAuthenticationCookie("token"),productRoutes);
app.use("/api/cart", checkForAuthenticationCookie("token"),userOnly,cartRoutes);
app.use("/api/order",checkForAuthenticationCookie("token"), userOnly,orderRoutes);
app.use("/api/payment",checkForAuthenticationCookie("token"),paymentWebhookRouter);

//ADMIN ENDPOINTS
app.use("/api/admin" ,checkForAuthenticationCookie("admin_token"),adminRoutes);
app.use("/api/admin/dashboard" ,checkForAuthenticationCookie("admin_token"),adminOnly,dashboardRoutes);
app.use("/api/admin/users" ,checkForAuthenticationCookie("admin_token"),adminOnly,adminUserRoutes);
app.use("/api/admin/orders" ,checkForAuthenticationCookie("admin_token"),adminOnly,adminOrderRoutes)
app.use("/api/admin/category",checkForAuthenticationCookie("admin_token"),adminOnly,adminCategoryRoutes)
app.use("/api/admin/product",checkForAuthenticationCookie("admin_token"),adminOnly,adminProductRoutes)

//CRON JOB

initializeCronJobs();
app.get('/health', async (req, res) => {
  try {
    // Lightest possible DB check
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'healthy', timestamp: new Date() });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: error.message });
  }
});
//Global Error
app.use(errorHandler);


//Listening to port
app.listen(PORT,() =>{console.log(`Server started at port : ${PORT}`)
})


//EXIT
process.on('SIGINT', async () => {
  console.log('\n Shutting down gracefully...');
  await prisma.$disconnect();
  console.log(' Database disconnected');
  process.exit(0);
});
