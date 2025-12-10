require("dotenv").config();
const cors = require("cors");
const express = require("express")
const path = require("path")
const cookieParser = require('cookie-parser')
const prisma = require("./config/database");
const PORT =3000;
const app = express();
const {checkForAuthenticationCookie} = require("./middlewares/authentication")
const stripe = require("./config/stripe")

app.use((req, res, next) => {
  console.log(`Incoming request: ${req.method} ${req.url}`);
  next();
});
//"http://localhost:5173",
//cors
app.use(cors({
  origin: "http://localhost:5174",
  credentials: true,
}));

//ROUTES//
const userRoutes = require("./routes/user");
const productRoutes = require("./routes/product");
const cartRoutes = require("./routes/cart");
const orderRoutes = require("./routes/order");
const paymentWebhookRouter = require("./routes/paymentWebhook");
const {handleWebhook} = require("./controllers/payment.js");
const { initializeCronJobs } = require("./services/cronjobs"); 
const { processExpiredReservations } = require("./services/reservationService");

// Run every 5 minutes
setInterval(async () => {
  await processExpiredReservations();
}, 5 * 60 * 1000);

app.post(
  "/api/payment/webhook",
  express.raw({ type: "application/json" }),
  handleWebhook
);
// app.post(
//   '/api/payment/webhook',
//   express.raw({ type: 'application/json' }),
//   (req, res) => {
//     const sig = req.headers['stripe-signature'];
//     let event;

//     try {
//       event = stripe.webhooks.constructEvent(
//         req.body,
//         sig,
//         process.env.STRIPE_WEBHOOK_SECRET
//       );
//     } catch (err) {
//       console.log(`⚠️  Webhook signature verification failed.`, err.message);
//       return res.sendStatus(400);
//     }

//     console.log('✅ Webhook received:', event.type);
//     res.sendStatus(200);
//   }
// );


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
