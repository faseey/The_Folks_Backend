require("dotenv").config();
const cors = require("cors");
const express = require("express")
const path = require("path")
const cookieParser = require('cookie-parser')
const prisma = require("./config/database");
const PORT =3000;
const app = express();
const {checkForAuthenticationCookie} = require("./middlewares/authentication")

app.use((req, res, next) => {
  console.log(`Incoming request: ${req.method} ${req.url}`);
  next();
});
//"http://localhost:5173",
//cors
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
}));

//ROUTES//
const userRoutes = require("./routes/user");
const productRoutes = require("./routes/product");
const cartRoutes = require("./routes/cart");
const orderRoutes = require("./routes/order");
const paymentWebhookRouter = require("./routes/paymentWebhook");
const { handleWebhook } = require("./controllers/paymentjs");
const { initializeCronJobs } = require("./services/cronjobs"); 
const { processExpiredReservations } = require("./services/reservationService");

// Run every 5 minutes
setInterval(async () => {
  await processExpiredReservations();
}, 5 * 60 * 1000);

app.post(
  "api/payment/webhook",
  express.raw({ type: "application/json" }),
  handleWebhook
);

//MIDDLEWARES//
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 
app.use(cookieParser());
app.use(checkForAuthenticationCookie("token"));


//APIS
app.use("/api/user" , userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/payment", paymentWebhookRouter);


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
