const { json } = require("express");
const prisma = require("../../config/database")


async function getAllUsers(req , res) {
    try{
            // Get total count
    const total = await prisma.user.count({  });
    console.log(total,"total users");
        let {limit =10 , page =1} = req.query;
    page = Math.max(parseInt(page) || 1, 1);
    limit = Math.min(Math.max(parseInt(limit) || 10, 1), 10); // max 100 items per page
    const skip = (page - 1) * limit;

    const allUsers = await prisma.user.findMany({
        skip,
        take :limit,
        select:{
        user_id:true,
         email: true,
         username:true,
         last_login:true,
         created_at:true,
         
        
        
        userProfile:{
                select:{
                    first_name:true,
                    last_name:true,
                    phone:true,
                }
            },
        _count:{
            select:{
                orders:true,
            }
        }
        },
    
    });
    const userIds = allUsers.map(u=> u.user_id)

    console.log(userIds)
    const spending = await prisma.order.groupBy({
        by:['user_id'],
        where:{
            user_id :{in :userIds},
            status:{
                in: ['pending', 'completed']
            }
        },
        _sum :{
            total_amount:true
        }
        })
        console.log(spending,"spending")
    const spendingMap = {};
    spending.forEach(s => {
        spendingMap[s.user_id] = s._sum.total_amount ||0
    });

    const result = allUsers.map(u=>({
        ...u,
        total_spent : spendingMap[u.user_id] || 0
    }))
    console.log("here")
    return res.status(200).json({
        result,
        "total user":total
    })

    }
    catch(error){
        console.log(error, "error in getting all users")
        return res.status(500).json({error :  "server error" })

    }
}



module.exports = {getAllUsers}