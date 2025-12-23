const prisma = require("../../config/database.js");
const bcrypt = require("bcryptjs");
const {createTokenForUser} = require("../../services/authentication.js")



async function adminLogin(req, res) {
  console.log("in  admin login");
  try {
    const { email, password } = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }
        if(user.role !=="admin"){
      return res.status(400).json({ error: "Invalid email or password of admin" });
    }
    // Compare password with stored hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // Password is correct!
    const token = createTokenForUser(user);
    res.cookie("token", token, {
      httpOnly: true,
      secure: true, // use false for Postman/localhost
      sameSite: "none",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: "Login successful",
    });
  } catch (error) {
    console.error(error,"Error in Admin Login");
    res.status(500).json({ error: "Server error" });
  }
}
async function adminSignout(req,res) {
  console.log("here in admin signout")
  try{
  res.clearCookie("token", {
    httpOnly: true,
    secure: true,      // same as login
    sameSite: "none",   // same as login
    path: "/",         // same as login
});
return res.status(200).json({message :"user has been signout"})
}catch(error){
  console.log(error,"Error in signout")
  return res.status(200).json({ message: "Logged out successfully" });
}
}

async function adminInfo(req ,res) {
  console.log("in user info", req.user)
  const userId = req.user?.user_id;
  try{
  if(!userId){
    return res.status(400).json({error :"login first"});
  }
  const user = await prisma.user.findUnique(
    {
      where:{user_id :userId},
      include:{
        userProfile:true
      }
    }
  );
  if(!user){
    return res.status(404).json({message:"user not found"})
  }
  if(!user.userProfile){
    res.json({
      "userProfile": null,
      "needProfile":true

    })
  }
  return res.json({
    userProfile: user.userProfile
  })

}catch(error){
    console.log(error);
    res.status(500).json({error:"Server error"})
  } 
}
async function updateAdminInfo(req, res) {
  
  try {
      const userId = req.user?.user_id;
      if(!userId){
        return res.status(400).json({error : "user not authenticated"})
      }
    const { first_name, last_name, phone,address,appartment,city,postal_code } = req.body;
      if(!first_name || !last_name || !phone || !address||!appartment||!city||!postal_code){
        return res.json({message:"all fields are reuiqred"})
      }
    // Find the user
    const user = await prisma.user.findUnique({ where: { user_id:userId } ,include:{userProfile : true}});
    if (!user) return res.status(404).json({ error: "User not found" });
      const updatedUserProfile = await prisma.userProfile.upsert({
        where:{profile_id:userId},
        update: {
          profile_id:userId,
          first_name,
          last_name,
          email:user.email,
          phone,
          address,
          appartment,
          city,
          postal_code
        },
        create :{
          profile_id:userId,
          first_name,
          last_name,
          email:user.email,
          phone,
          address,
          appartment,
          city,
          postal_code
        }

      })
      return res.json({message : "user profile completed successfully","userProfile" : updatedUserProfile})

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
}
module.exports ={updateAdminInfo,adminInfo,adminLogin , adminSignout}