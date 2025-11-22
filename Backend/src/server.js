require("dotenv").config();
const express = require("express")
const path = require("path")
const cookieParser = require('cookie-parser')
const prisma = require("./config/database");
const PORT =3000;
const app = express()

//ROUTES//
const userRoutes = require("./routes/user");
const productRoutes = require("./routes/product");
const cartRoutes = require("./routes/cart");


//MIDDLEWARES//
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 
app.use(cookieParser());

//APIS
app.use("/api/user" , userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);

//EXIT
process.on('SIGINT', async () => {
  console.log('\n Shutting down gracefully...');
  await prisma.$disconnect();
  console.log(' Database disconnected');
  process.exit(0);
});

app.listen(PORT,() =>{console.log(`Server started at port : ${PORT}`)
})
