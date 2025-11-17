const express = require("express")

const PORT =3000;
const app = express();


app.get("/",(req,res)=> {
    return res.json("hello");
})

app.listen(PORT,() =>{console.log(`Server started at port : ${PORT}`)
})
